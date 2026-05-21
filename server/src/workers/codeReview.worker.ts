import Bull from 'bull';
import path from 'path';
import fs from 'fs';
import os from 'os';
import unzipper from 'unzipper';
import { prisma } from '../lib/prisma';
import { reviewCode } from '../services/ai.service';
import { sendReviewCompleteEmail, sendReviewFailedEmail } from '../services/email.service';
import { getCodeReviewQueue, CodeReviewJobData } from '../services/queue.service';

const ALLOWED_EXTENSIONS = new Set([
  '.js', '.ts', '.jsx', '.tsx', '.py', '.go', '.java', '.rb', '.php',
  '.cs', '.cpp', '.c', '.rs', '.vue', '.svelte', '.html', '.css', '.scss',
  '.sql', '.sh', '.yaml', '.yml', '.json', '.env.example',
]);

const SKIP_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', '__pycache__',
  '.next', '.nuxt', 'vendor', 'coverage', '.cache',
]);

const MAX_FILE_SIZE = 100 * 1024; // 100 KB per file
const MAX_TOTAL_CHARS = 200_000; // ~50K tokens

function calculateScore(findings: Array<{ severity: string }>): number {
  let score = 100;
  for (const f of findings) {
    if (f.severity === 'CRITICAL') score -= 15;
    else if (f.severity === 'WARNING') score -= 5;
    else if (f.severity === 'SUGGESTION') score -= 1;
  }
  return Math.max(0, score);
}

async function processReview(job: Bull.Job<CodeReviewJobData>): Promise<void> {
  const { reviewId, userId, zipBuffer: zipBase64, userNotes, focusAreas } = job.data;
  const tmpDir = path.join(os.tmpdir(), `review-${reviewId}`);
  const extractDir = path.join(tmpDir, 'extracted');

  try {
    // Update status to PROCESSING
    await prisma.codeReview.update({
      where: { id: reviewId },
      data: { status: 'PROCESSING' },
    });

    // Write ZIP to temp dir
    fs.mkdirSync(tmpDir, { recursive: true });
    const zipPath = path.join(tmpDir, 'original.zip');
    const zipBuf = Buffer.from(zipBase64, 'base64');
    fs.writeFileSync(zipPath, zipBuf);

    // Unzip with security check
    fs.mkdirSync(extractDir, { recursive: true });
    await new Promise<void>((resolve, reject) => {
      fs.createReadStream(zipPath)
        .pipe(unzipper.Extract({ path: extractDir }))
        .on('close', resolve)
        .on('error', reject);
    });

    // Recursively scan for code files
    const files: Array<{ path: string; content: string }> = [];
    const fileTree: string[] = [];

    function scanDir(dir: string, prefix = ''): void {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;

        // Security check: path traversal
        const resolved = path.resolve(fullPath);
        if (!resolved.startsWith(path.resolve(extractDir))) {
          continue;
        }

        if (entry.isDirectory()) {
          if (SKIP_DIRS.has(entry.name)) continue;
          fileTree.push(`${relPath}/`);
          scanDir(fullPath, relPath);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (!ALLOWED_EXTENSIONS.has(ext)) continue;

          const stat = fs.statSync(fullPath);
          if (stat.size > MAX_FILE_SIZE) {
            fileTree.push(`${relPath} (skipped: too large)`);
            continue;
          }

          fileTree.push(relPath);
          const content = fs.readFileSync(fullPath, 'utf-8');
          files.push({ path: relPath, content });
        }
      }
    }

    scanDir(extractDir);

    // Build prompt content
    const treeStr = fileTree.join('\n');
    let contentsStr = '';
    let totalChars = 0;

    for (const file of files) {
      const chunk = `\n\n--- FILE: ${file.path} ---\n${file.content}`;
      if (totalChars + chunk.length > MAX_TOTAL_CHARS) break;
      contentsStr += chunk;
      totalChars += chunk.length;
    }

    if (files.length === 0) {
      throw new Error('No supported code files found in the ZIP');
    }

    // Call Gemini AI
    let result;
    try {
      result = await reviewCode(treeStr, contentsStr, userNotes, focusAreas);
    } catch (aiErr) {
      const aiMsg = (aiErr as Error).message || '';
      if (aiMsg.includes('API_KEY_INVALID') || aiMsg.includes('API Key not found')) {
        throw new Error('AI service is misconfigured (invalid API key). Please contact support.');
      }
      if (aiMsg.includes('QUOTA_EXCEEDED') || aiMsg.includes('Resource has been exhausted')) {
        throw new Error('AI quota exceeded. Please try again later.');
      }
      throw aiErr;
    }

    // Calculate score
    const overallScore = calculateScore(result.findings);

    // Save findings to DB
    await prisma.$transaction([
      prisma.finding.createMany({
        data: result.findings.map((f) => ({
          reviewId,
          severity: f.severity as any,
          category: f.category,
          title: f.title,
          description: f.description,
          filePath: f.filePath,
          lineNumber: f.lineNumber,
          suggestion: f.suggestion,
        })),
      }),
      prisma.codeReview.update({
        where: { id: reviewId },
        data: {
          status: 'COMPLETE',
          overallScore,
          summary: result.summary,
          completedAt: new Date(),
        },
      }),
    ]);

    // Create notification
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      const review = await prisma.codeReview.findUnique({ where: { id: reviewId } });
      await prisma.notification.create({
        data: {
          userId,
          type: 'review_complete',
          title: 'Code review complete!',
          body: `Your review of "${review?.title}" is ready. Score: ${overallScore}/100`,
          metadata: { reviewId, score: overallScore },
        },
      });

      // Send email
      try {
        await sendReviewCompleteEmail(user.email, user.name, review?.title || 'Your project', overallScore, reviewId);
      } catch (emailErr) {
        console.error('[Worker] Email send failed:', emailErr);
      }
    }

  } catch (err) {
    console.error(`[Worker] Review ${reviewId} failed:`, err);

    await prisma.codeReview.update({
      where: { id: reviewId },
      data: { status: 'FAILED' },
    });

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      const review = await prisma.codeReview.findUnique({ where: { id: reviewId } });
      await prisma.notification.create({
        data: {
          userId,
          type: 'review_failed',
          title: 'Code review failed',
          body: `We couldn't process "${review?.title}". Please try re-uploading.`,
          metadata: { reviewId },
        },
      });
      try {
        await sendReviewFailedEmail(user.email, user.name, review?.title || 'Your project');
      } catch {}
    }

    throw err;
  } finally {
    // Always clean up temp files
    try {
      if (fs.existsSync(tmpDir)) {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    } catch (cleanupErr) {
      console.error('[Worker] Cleanup failed:', cleanupErr);
    }
  }
}

// Start the worker
export function startWorker(): void {
  const queue = getCodeReviewQueue();
  queue.process(2, processReview); // Process 2 at a time
  console.log('[Worker] Code review worker started');
}

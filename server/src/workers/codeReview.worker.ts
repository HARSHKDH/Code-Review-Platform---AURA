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

    const zip = await unzipper.Open.buffer(Buffer.from(zipBase64, 'base64'));
    if (zip.files.length > 2000) throw Error('Too many ZIP entries');
    const files: Array<{path:string;content:string}> = [];
    const fileTree: string[] = [];
    let total = 0;
    for (const entry of zip.files) {
      const rel = entry.path.replace(/\\/g, '/');
      if (entry.type !== 'File' || rel.startsWith('/') || rel.split('/').some(p=>p==='..'||SKIP_DIRS.has(p)||p.startsWith('.'))) continue;
      if (!ALLOWED_EXTENSIONS.has(path.extname(rel).toLowerCase())) continue;
      if (entry.uncompressedSize > MAX_FILE_SIZE || total >= MAX_TOTAL_CHARS) continue;
      let size = 0;
      const chunks: Buffer[] = [];
      for await (const chunk of entry.stream()) {
        size += chunk.length;
        if (size > MAX_FILE_SIZE || total + size > MAX_TOTAL_CHARS) throw Error('ZIP exceeds content limits');
        chunks.push(Buffer.from(chunk));
      }
      total += size;
      fileTree.push(rel);
      files.push({path:rel,content:Buffer.concat(chunks).toString('utf8')});
    }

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
  queue.process(1, processReview); // Process 2 at a time
  console.log('[Worker] Code review worker started');
}

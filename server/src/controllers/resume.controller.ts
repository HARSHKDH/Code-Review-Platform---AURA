import { Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { analyzeResume, scoreATS, chatWithResume, analyzeCustomTemplate, fillCustomTemplate, customTemplateChatMessage } from '../services/ai.service';
import { uploadToS3, buildS3Key } from '../services/s3.service'; // auto-routes to local or S3
import { generatePdf } from '../services/pdf.service';
import { AppError } from '../middleware/error.middleware';
import { AuthRequest } from '../middleware/auth.middleware';
import { Request } from 'express';
import { randomBytes } from 'crypto';
import { z } from 'zod';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfParse = require('pdf-parse');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const mammoth = require('mammoth');

function wrapAiError(err: unknown): AppError {
  const msg = (err as Error).message || '';
  if (msg.includes('API_KEY_INVALID') || msg.includes('API Key not found') || msg.includes('API key not valid')) {
    return new AppError('AI service is misconfigured: invalid API key. Please contact support.', 503);
  }
  if (msg.includes('QUOTA_EXCEEDED') || msg.includes('Resource has been exhausted')) {
    return new AppError('AI quota exceeded. Please try again later.', 429);
  }
  if (msg.includes('fetch') || msg.includes('network') || msg.toLowerCase().includes('timeout')) {
    return new AppError('AI service is temporarily unavailable. Please try again.', 503);
  }
  return new AppError(`AI analysis failed: ${msg}`, 500);
}

// ─── Get Templates ───────────────────────────────────────────────
export async function getTemplates(_req: Request, res: Response, next: NextFunction) {
  try {
    const templates = await prisma.resumeTemplate.findMany({
      where: { isActive: true },
      select: { id: true, name: true, description: true, previewUrl: true },
    });
    res.json({ success: true, templates });
  } catch (err) { next(err); }
}

// ─── Analyze Upload ──────────────────────────────────────────────
export async function analyzeUpload(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.file) throw new AppError('No file uploaded', 400);

    const { buffer, mimetype, originalname } = req.file;
    let text = '';

    if (mimetype === 'application/pdf' || originalname.endsWith('.pdf')) {
      try {
        const data = await pdfParse(buffer);
        text = data.text;
      } catch (pdfErr) {
        console.error('[Resume] PDF parse error:', pdfErr);
        throw new AppError('Failed to read the PDF file. Please ensure it is not password-protected or corrupted.', 400);
      }
    } else if (
      mimetype.includes('word') ||
      originalname.endsWith('.docx') ||
      originalname.endsWith('.doc')
    ) {
      const result = await mammoth.extractRawText({ buffer });
      text = result.value;
    } else {
      throw new AppError('Only PDF and DOCX files are supported', 400);
    }

    if (!text.trim()) throw new AppError('Could not extract text from the file', 400);

    // Upload original to S3 (fire-and-forget)
    const s3Key = buildS3Key('resumes/uploads', req.user!.userId, originalname);
    let sourceFileUrl: string | undefined;
    try {
      sourceFileUrl = await uploadToS3(buffer, s3Key, mimetype);
    } catch (s3Err) {
      console.error('[Resume] S3 upload failed:', s3Err);
    }

    let result;
    try {
      result = await analyzeResume(text);
    } catch (aiErr) {
      throw wrapAiError(aiErr);
    }

    res.json({
      success: true,
      detectedFields: result.detectedFields,
      data: result.data,
      sourceFileUrl,
    });
  } catch (err) { next(err); }
}

// ─── Create Resume ───────────────────────────────────────────────
export async function createResume(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { title, templateId, detectedFields, formData, sourceFileUrl } = z.object({
      title: z.string().min(1),
      templateId: z.string(),
      detectedFields: z.array(z.string()),
      formData: z.record(z.string(), z.unknown()),
      sourceFileUrl: z.string().optional(),
    }).parse(req.body);

    const resume = await prisma.resume.create({
      data: {
        userId: req.user!.userId,
        title,
        templateId,
        detectedFields,
        formData: formData as any, // eslint-disable-line @typescript-eslint/no-explicit-any
        sourceFileUrl,
      },
    });

    res.status(201).json({ success: true, resume });
  } catch (err) { next(err); }
}

// ─── Get Resume ──────────────────────────────────────────────────
export async function getResume(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const resume = await prisma.resume.findFirst({
      where: { id, userId: req.user!.userId },
    });
    if (!resume) throw new AppError('Resume not found', 404);
    res.json({ success: true, resume });
  } catch (err) { next(err); }
}

// ─── Update Resume ───────────────────────────────────────────────
export async function updateResume(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const resume = await prisma.resume.findFirst({
      where: { id, userId: req.user!.userId },
    });
    if (!resume) throw new AppError('Resume not found', 404);

    const { title, templateId, detectedFields, formData } = req.body;

    const updated = await prisma.resume.update({
      where: { id },
      data: {
        ...(title && { title }),
        ...(templateId && { templateId }),
        ...(detectedFields && { detectedFields }),
        ...(formData && { formData }),
      },
    });

    res.json({ success: true, resume: updated });
  } catch (err) { next(err); }
}

// ─── Export Resume ───────────────────────────────────────────────
export async function exportResume(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const resume = await prisma.resume.findFirst({
      where: { id, userId: req.user!.userId },
    });
    if (!resume) throw new AppError('Resume not found', 404);

    const template = await prisma.resumeTemplate.findUnique({
      where: { id: resume.templateId },
    });
    if (!template) throw new AppError('Template not found', 404);

    // Inject form data into HTML template
    const html = template.htmlTemplate.replace(
      '__RESUME_DATA__',
      JSON.stringify(resume.formData)
    );

    const pdfBuffer = await generatePdf(html);

    // Stream PDF directly to the browser — instant download, no storage needed
    const safeTitle = resume.title.replace(/[^a-zA-Z0-9_\- ]/g, '').trim() || 'resume';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  } catch (err) { next(err); }
}

// ─── Share Resume ────────────────────────────────────────────────
export async function shareResume(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const resume = await prisma.resume.findFirst({
      where: { id, userId: req.user!.userId },
    });
    if (!resume) throw new AppError('Resume not found', 404);

    const shareToken = resume.shareToken || randomBytes(16).toString('hex');

    await prisma.resume.update({
      where: { id: resume.id },
      data: { shareToken, isPublic: true },
    });

    const shareUrl = `${process.env.CLIENT_URL}/resume/share/${shareToken}`;
    res.json({ success: true, shareUrl, shareToken });
  } catch (err) { next(err); }
}

// ─── Get Shared Resume (public) ──────────────────────────────────
export async function getSharedResume(req: Request, res: Response, next: NextFunction) {
  try {
    const token = String(req.params.token);
    const resume = await prisma.resume.findUnique({
      where: { shareToken: token },
      include: { user: { select: { name: true } } },
    });
    if (!resume || !resume.isPublic) throw new AppError('Resume not found or not public', 404);

    const template = await prisma.resumeTemplate.findUnique({
      where: { id: resume.templateId },
    });

    res.json({ success: true, resume, template });
  } catch (err) { next(err); }
}

// ─── Delete Resume ───────────────────────────────────────────────
export async function deleteResume(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const resume = await prisma.resume.findFirst({
      where: { id, userId: req.user!.userId },
    });
    if (!resume) throw new AppError('Resume not found', 404);

    await prisma.resume.delete({ where: { id } });
    res.json({ success: true, message: 'Resume deleted' });
  } catch (err) { next(err); }
}

// ─── ATS Score ───────────────────────────────────────────────────
export async function getATSScore(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const resume = await prisma.resume.findFirst({
      where: { id, userId: req.user!.userId },
    });
    if (!resume) throw new AppError('Resume not found', 404);

    // Get the score based on formData
    let score;
    try {
      score = await scoreATS(resume.formData as Record<string, unknown>);
    } catch (aiErr) {
      throw wrapAiError(aiErr);
    }

    res.json({ success: true, score });
  } catch (err) { next(err); }
}

// ─── ATS Check (raw data, no resume record needed) ───────────────
export async function atsCheckRaw(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { formData } = req.body;
    if (!formData || typeof formData !== 'object') throw new AppError('formData is required', 400);

    let score;
    try {
      score = await scoreATS(formData as Record<string, unknown>);
    } catch (aiErr) {
      throw wrapAiError(aiErr);
    }

    res.json({ success: true, score });
  } catch (err) { next(err); }
}

// ─── Chat with Resume ────────────────────────────────────────────
export async function chatAboutResume(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const resume = await prisma.resume.findFirst({
      where: { id, userId: req.user!.userId },
    });
    if (!resume) throw new AppError('Resume not found', 404);

    const { message, history } = req.body;
    
    if (!message) throw new AppError('Message is required', 400);

    let reply;
    try {
      reply = await chatWithResume(
        message, 
        resume.formData as Record<string, unknown>, 
        history || []
      );
    } catch (aiErr) {
      throw wrapAiError(aiErr);
    }

    res.json({ success: true, reply });
  } catch (err) { next(err); }
}

// ─── Custom Template: Analyze uploaded HTML ───────────────────────
export async function analyzeCustomTemplateFn(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const file = req.file;
    if (!file) throw new AppError('No HTML file uploaded', 400);

    const htmlContent = file.buffer.toString('utf-8');
    if (!htmlContent.trim()) throw new AppError('Uploaded file appears to be empty', 400);

    let analysis;
    try {
      analysis = await analyzeCustomTemplate(htmlContent);
    } catch (aiErr) {
      throw wrapAiError(aiErr);
    }

    res.json({ success: true, analysis, htmlContent });
  } catch (err) { next(err); }
}

// ─── Custom Template: Chat to collect answers ────────────────────
export async function customTemplateChatFn(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { message, fields, answers, history } = req.body;
    if (!message || !fields) throw new AppError('message and fields are required', 400);

    let result;
    try {
      result = await customTemplateChatMessage(message, fields, answers || {}, history || []);
    } catch (aiErr) {
      throw wrapAiError(aiErr);
    }

    res.json({ success: true, ...result });
  } catch (err) { next(err); }
}

// ─── Custom Template: Fill + Export as PDF ───────────────────────
export async function exportCustomTemplate(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { htmlTemplate, fields, answers } = req.body;
    if (!htmlTemplate || !fields || !answers) throw new AppError('htmlTemplate, fields and answers are required', 400);

    let filledHtml;
    try {
      filledHtml = await fillCustomTemplate(htmlTemplate, fields, answers);
    } catch (aiErr) {
      throw wrapAiError(aiErr);
    }

    const pdfBuffer = await generatePdf(filledHtml);

    const candidateName = answers['full_name'] || answers['name'] || 'resume';
    const safeTitle = candidateName.replace(/[^a-zA-Z0-9_\- ]/g, '').trim();

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeTitle || 'custom-resume'}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  } catch (err) { next(err); }
}

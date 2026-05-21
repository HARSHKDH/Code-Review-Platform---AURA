import { Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { uploadToS3, buildS3Key } from '../services/s3.service';
import { enqueueCodeReview } from '../services/queue.service';
import { generatePdf } from '../services/pdf.service';
import { AppError } from '../middleware/error.middleware';
import { AuthRequest } from '../middleware/auth.middleware';
import { z } from 'zod';

// ─── Submit Review ────────────────────────────────────────────────
export async function submitReview(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.file) throw new AppError('No ZIP file uploaded', 400);

    const { title, notes, focusAreas } = z.object({
      title: z.string().min(1).max(200),
      notes: z.string().max(2000).optional().default(''),
      focusAreas: z.string().optional().default('[]'),
    }).parse(req.body);

    const parsedFocusAreas: string[] = JSON.parse(focusAreas);
    const userId = req.user!.userId;

    // Upload to S3
    const s3Key = buildS3Key('reviews/zips', userId, req.file.originalname);
    let originalZipUrl = '';
    try {
      originalZipUrl = await uploadToS3(req.file.buffer, s3Key, 'application/zip');
    } catch (s3Err) {
      console.error('[Review] S3 upload failed, continuing without URL:', s3Err);
    }

    // Create DB record
    const review = await prisma.codeReview.create({
      data: {
        userId,
        title,
        originalZipUrl,
        userNotes: notes,
        focusAreas: parsedFocusAreas,
        status: 'QUEUED',
      },
    });

    // Enqueue job (pass buffer as base64)
    await enqueueCodeReview({
      reviewId: review.id,
      userId,
      zipBuffer: req.file.buffer.toString('base64'),
      userNotes: notes,
      focusAreas: parsedFocusAreas,
    });

    res.status(201).json({ success: true, reviewId: review.id, status: 'QUEUED' });
  } catch (err) { next(err); }
}

// ─── Get Review ───────────────────────────────────────────────────
export async function getReview(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const review = await prisma.codeReview.findFirst({
      where: { id, userId: req.user!.userId },
      include: {
        findings: { orderBy: [{ severity: 'asc' }, { category: 'asc' }] },
        parentReview: { select: { id: true, overallScore: true, title: true } },
      },
    });
    if (!review) throw new AppError('Review not found', 404);
    res.json({ success: true, review });
  } catch (err) { next(err); }
}

// ─── Get Status ───────────────────────────────────────────────────
export async function getReviewStatus(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const review = await prisma.codeReview.findFirst({
      where: { id, userId: req.user!.userId },
      select: { id: true, status: true, overallScore: true },
    });
    if (!review) throw new AppError('Review not found', 404);
    res.json({ success: true, status: review.status, overallScore: review.overallScore });
  } catch (err) { next(err); }
}

// ─── List Reviews ─────────────────────────────────────────────────
export async function listReviews(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const status = String(req.query.status ?? '');
    const search = String(req.query.search ?? '');
    const page = String(req.query.page ?? '1');
    const limit = String(req.query.limit ?? '20');
    const dateRange = String(req.query.dateRange ?? '');

    const where: Record<string, unknown> = { userId: req.user!.userId };
    if (status && status !== 'all') where.status = status.toUpperCase();
    if (search) where.title = { contains: search, mode: 'insensitive' };

    if (dateRange) {
      const days = ({ '7d': 7, '30d': 30, '90d': 90 } as Record<string, number>)[dateRange];
      if (days) where.createdAt = { gte: new Date(Date.now() - days * 86400000) };
    }

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);

    const [reviews, total] = await Promise.all([
      prisma.codeReview.findMany({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        where: where as any,
        orderBy: { createdAt: 'desc' },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        include: {
          _count: { select: { findings: true } },
          findings: { select: { severity: true, isFixed: true } },
          parentReview: { select: { overallScore: true } },
        },
      }),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma.codeReview.count({ where: where as any }),
    ]);

    res.json({ success: true, reviews, total, page: pageNum, limit: limitNum });
  } catch (err) { next(err); }
}

// ─── Resubmit Review ─────────────────────────────────────────────
export async function resubmitReview(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.file) throw new AppError('No ZIP file uploaded', 400);

    const id = String(req.params.id);
    const parentReview = await prisma.codeReview.findFirst({
      where: { id, userId: req.user!.userId },
    });
    if (!parentReview) throw new AppError('Parent review not found', 404);

    const { notes } = req.body;
    const userId = req.user!.userId;

    const s3Key = buildS3Key('reviews/zips', userId, req.file.originalname);
    let originalZipUrl = '';
    try {
      originalZipUrl = await uploadToS3(req.file.buffer, s3Key, 'application/zip');
    } catch {}

    const review = await prisma.codeReview.create({
      data: {
        userId,
        title: parentReview.title,
        originalZipUrl,
        userNotes: notes || parentReview.userNotes,
        focusAreas: parentReview.focusAreas,
        parentReviewId: parentReview.id,
        status: 'QUEUED',
      },
    });

    await enqueueCodeReview({
      reviewId: review.id,
      userId,
      zipBuffer: req.file.buffer.toString('base64'),
      userNotes: notes || parentReview.userNotes || '',
      focusAreas: parentReview.focusAreas,
    });

    res.status(201).json({ success: true, reviewId: review.id, status: 'QUEUED' });
  } catch (err) { next(err); }
}

// ─── Toggle Finding Fixed ─────────────────────────────────────────
export async function toggleFinding(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const finding = await prisma.finding.findFirst({
      where: { id, review: { userId: req.user!.userId } },
    });
    if (!finding) throw new AppError('Finding not found', 404);

    const updated = await prisma.finding.update({
      where: { id },
      data: {
        isFixed: !finding.isFixed,
        fixedAt: !finding.isFixed ? new Date() : null,
      },
    });

    res.json({ success: true, finding: updated });
  } catch (err) { next(err); }
}

// ─── Delete Review ────────────────────────────────────────────────
export async function deleteReview(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const review = await prisma.codeReview.findFirst({
      where: { id, userId: req.user!.userId },
    });
    if (!review) throw new AppError('Review not found', 404);

    await prisma.codeReview.delete({ where: { id } });
    res.json({ success: true, message: 'Review deleted' });
  } catch (err) { next(err); }
}

// ─── Export Review PDF ────────────────────────────────────────────
export async function exportReviewPdf(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const review = await prisma.codeReview.findFirst({
      where: { id, userId: req.user!.userId },
      include: { findings: true },
    });
    if (!review) throw new AppError('Review not found', 404);

    const severityColor: Record<string, string> = {
      CRITICAL: '#ef4444',
      WARNING: '#f59e0b',
      SUGGESTION: '#3b82f6',
    };

    const findingsHtml = review.findings.map((f: {
      severity: string; category: string; isFixed: boolean;
      title: string; filePath: string | null; lineNumber: number | null;
      description: string; suggestion: string;
    }) => `
      <div style="margin-bottom:16px;padding:16px;border-radius:8px;border-left:4px solid ${severityColor[f.severity]};background:#f9fafb;">
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;">
          <span style="background:${severityColor[f.severity]}20;color:${severityColor[f.severity]};padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;">${f.severity}</span>
          <span style="background:#e5e7eb;color:#374151;padding:2px 8px;border-radius:4px;font-size:11px;">${f.category}</span>
          ${f.isFixed ? '<span style="background:#dcfce7;color:#16a34a;padding:2px 8px;border-radius:4px;font-size:11px;">✓ Fixed</span>' : ''}
        </div>
        <h3 style="margin:0 0 6px;font-size:14px;color:#111827;">${f.title}</h3>
        ${f.filePath ? `<p style="margin:0 0 6px;font-size:12px;color:#6b7280;">📁 ${f.filePath}${f.lineNumber ? ` · Line ${f.lineNumber}` : ''}</p>` : ''}
        <p style="margin:0 0 8px;font-size:13px;color:#374151;">${f.description}</p>
        <div style="background:#f3f4f6;padding:8px;border-radius:4px;font-size:12px;color:#374151;"><strong>Fix:</strong> ${f.suggestion}</div>
      </div>
    `).join('');

    const html = `
      <!DOCTYPE html><html><body style="font-family:Arial,sans-serif;margin:0;padding:24px;color:#111827;">
        <div style="text-align:center;margin-bottom:32px;padding-bottom:16px;border-bottom:2px solid #7c3aed;">
          <h1 style="color:#7c3aed;font-size:28px;margin:0;">✦ Aura Code Review Report</h1>
          <h2 style="font-size:18px;color:#374151;margin:8px 0 0;">${review.title}</h2>
          <p style="color:#6b7280;font-size:13px;">Score: <strong style="color:${review.overallScore && review.overallScore >= 80 ? '#22c55e' : review.overallScore && review.overallScore >= 60 ? '#f59e0b' : '#ef4444'};font-size:24px;">${review.overallScore || 0}/100</strong></p>
        </div>
        ${review.summary ? `<p style="margin-bottom:24px;color:#374151;line-height:1.6;">${review.summary}</p>` : ''}
        <h2 style="font-size:16px;color:#111827;margin-bottom:16px;">Findings (${review.findings.length})</h2>
        ${findingsHtml}
      </body></html>
    `;

    const pdfBuffer = await generatePdf(html);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="aura-review-${review.id}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) { next(err); }
}

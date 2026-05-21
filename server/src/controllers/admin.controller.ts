import { Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { deleteAllUserTokens } from '../lib/redis';
import { sendBanEmail } from '../services/email.service';
import { AppError } from '../middleware/error.middleware';
import { AuthRequest } from '../middleware/auth.middleware';
import { z } from 'zod';

export async function getStats(_req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalUsers, reviewsToday, totalReviews] = await Promise.all([
      prisma.user.count(),
      prisma.codeReview.count({ where: { createdAt: { gte: today } } }),
      prisma.codeReview.count(),
    ]);

    // Reviews per day (last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);
    const reviewsByDay = await prisma.codeReview.groupBy({
      by: ['createdAt'],
      where: { createdAt: { gte: thirtyDaysAgo } },
      _count: { id: true },
    });

    const latestReviews = await prisma.codeReview.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { user: { select: { name: true, email: true } } },
    });

    res.json({ success: true, stats: { totalUsers, reviewsToday, totalReviews }, reviewsByDay, latestReviews });
  } catch (err) { next(err); }
}

export async function listUsers(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const search = String(req.query.search ?? '');
    const role = String(req.query.role ?? '');
    const status = String(req.query.status ?? '');
    const page = String(req.query.page ?? '1');
    const limit = String(req.query.limit ?? '20');

    const where: Record<string, unknown> = {};
    if (search) where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
    if (role) where.role = role.toUpperCase();
    if (status === 'banned') where.isBanned = true;
    if (status === 'active') where.isBanned = false;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        where: where as any,
        orderBy: { createdAt: 'desc' },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        select: {
          id: true, name: true, email: true, role: true, isVerified: true,
          isBanned: true, banReason: true, createdAt: true, avatarUrl: true,
          _count: { select: { codeReviews: true, resumes: true } },
        },
      }),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma.user.count({ where: where as any }),
    ]);

    res.json({ success: true, users, total });
  } catch (err) { next(err); }
}

export async function banUser(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { reason } = z.object({ reason: z.string().min(1) }).parse(req.body);
    const id = String(req.params.id);

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new AppError('User not found', 404);
    if (user.role === 'ADMIN') throw new AppError('Cannot ban an admin', 400);

    await prisma.user.update({
      where: { id },
      data: { isBanned: true, banReason: reason },
    });

    // Invalidate all sessions
    await deleteAllUserTokens(id);

    try {
      await sendBanEmail(user.email, user.name, reason);
    } catch {}

    res.json({ success: true, message: 'User banned' });
  } catch (err) { next(err); }
}

export async function unbanUser(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    await prisma.user.update({
      where: { id },
      data: { isBanned: false, banReason: null },
    });
    res.json({ success: true, message: 'User unbanned' });
  } catch (err) { next(err); }
}

export async function changeRole(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { role } = z.object({ role: z.enum(['USER', 'ADMIN']) }).parse(req.body);
    const id = String(req.params.id);
    if (id === req.user!.userId) throw new AppError('Cannot change your own role', 400);

    await prisma.user.update({ where: { id }, data: { role } });
    res.json({ success: true, message: `Role changed to ${role}` });
  } catch (err) { next(err); }
}

export async function listAllReviews(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const page = String(req.query.page ?? '1');
    const limit = String(req.query.limit ?? '20');
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);

    const [reviews, total] = await Promise.all([
      prisma.codeReview.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        include: { user: { select: { name: true, email: true } } },
      }),
      prisma.codeReview.count(),
    ]);

    res.json({ success: true, reviews, total });
  } catch (err) { next(err); }
}

export async function deleteReview(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    await prisma.codeReview.delete({ where: { id } });
    res.json({ success: true, message: 'Review deleted' });
  } catch (err) { next(err); }
}

export async function listTemplates(_req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const templates = await prisma.resumeTemplate.findMany({ orderBy: { name: 'asc' } });
    res.json({ success: true, templates });
  } catch (err) { next(err); }
}

export async function createTemplate(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const data = z.object({
      name: z.string().min(1),
      description: z.string(),
      previewUrl: z.string(),
      htmlTemplate: z.string(),
    }).parse(req.body);

    const template = await prisma.resumeTemplate.create({ data });
    res.status(201).json({ success: true, template });
  } catch (err) { next(err); }
}

export async function updateTemplate(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const { name, description, previewUrl, htmlTemplate, isActive } = req.body;
    const template = await prisma.resumeTemplate.update({
      where: { id },
      data: { name, description, previewUrl, htmlTemplate, isActive },
    });
    res.json({ success: true, template });
  } catch (err) { next(err); }
}

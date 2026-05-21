import { Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { cacheGet, cacheSet } from '../lib/redis';
import { AuthRequest } from '../middleware/auth.middleware';

export async function getDashboard(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.userId;
    const cacheKey = `dashboard:${userId}`;

    const cached = await cacheGet(cacheKey);
    if (cached) {
      return res.json({ success: true, ...JSON.parse(cached) });
    }

    const [
      resumeCount,
      reviewCount,
      recentReviews,
      unreadCount,
      fixedFindings,
    ] = await Promise.all([
      prisma.resume.count({ where: { userId } }),
      prisma.codeReview.count({ where: { userId } }),
      prisma.codeReview.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true, title: true, status: true, overallScore: true,
          createdAt: true,
          _count: { select: { findings: true } },
        },
      }),
      prisma.notification.count({ where: { userId, isRead: false } }),
      prisma.finding.count({
        where: { review: { userId }, isFixed: true },
      }),
    ]);

    // Average score
    const scoreAgg = await prisma.codeReview.aggregate({
      where: { userId, status: 'COMPLETE', overallScore: { not: null } },
      _avg: { overallScore: true },
    });

    const data = {
      stats: {
        resumeCount,
        reviewCount,
        averageScore: scoreAgg._avg.overallScore ? Math.round(scoreAgg._avg.overallScore) : null,
        fixedIssues: fixedFindings,
      },
      recentReviews,
      unreadCount,
    };

    await cacheSet(cacheKey, JSON.stringify(data), 60);
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
}

import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { Request, Response } from 'express';

const rateLimitResponse = (_req: Request, res: Response) => {
  res.status(429).json({
    success: false,
    message: 'Too many requests. Please slow down.',
  });
};

export const globalRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 500,            // generous global limit
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitResponse,
  skip: () => process.env.NODE_ENV === 'development', // skip entirely in dev
});

export const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'development' ? 100 : 20,
  handler: rateLimitResponse,
  skipSuccessfulRequests: true,
});

export const registerRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: process.env.NODE_ENV === 'development' ? 100 : 20,
  handler: rateLimitResponse,
});

export const forgotPasswordRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'development' ? 100 : 10,
  handler: rateLimitResponse,
});

export const resumeAnalyzeRateLimit = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 1 day
  max: process.env.NODE_ENV === 'development' ? 200 : 50,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  keyGenerator: (req, res) => (req as any).user?.userId || ipKeyGenerator(req.ip || 'unknown'),
  handler: rateLimitResponse,
});

export const reviewSubmitRateLimit = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 1 day
  max: process.env.NODE_ENV === 'development' ? 200 : 10,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  keyGenerator: (req, res) => (req as any).user?.userId || ipKeyGenerator(req.ip || 'unknown'),
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: 'Daily review limit reached. Try again tomorrow.',
      limitReached: true,
    });
  },
});

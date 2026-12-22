import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from '../lib/prisma';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../lib/jwt';
import { setRefreshToken, validateRefreshToken, deleteRefreshToken } from '../lib/redis';
import { sendVerificationEmail, sendPasswordResetOtpEmail } from '../services/email.service';
import { AppError } from '../middleware/error.middleware';
import { AuthRequest } from '../middleware/auth.middleware';
import { z } from 'zod';

const REFRESH_TTL = 7 * 24 * 60 * 60; // 7 days in seconds

function generateOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

function setRefreshCookie(res: Response, token: string): void {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: REFRESH_TTL * 1000,
    path: '/',
  });
}

// ─── Register ─────────────────────────────────────────────────────
export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const schema = z.object({
      name: z.string().min(2),
      email: z.string().email(),
      password: z.string()
        .min(8)
        .regex(/[A-Z]/, 'Must contain uppercase')
        .regex(/[0-9]/, 'Must contain number')
        .regex(/[^a-zA-Z0-9]/, 'Must contain special character'),
    });

    const { name, email, password } = schema.parse(req.body);

    if (process.env.NODE_ENV === 'production' && (!process.env.BREVO_API_KEY || !process.env.EMAIL_FROM)) throw new AppError('Email verification is not configured yet.', 503);
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new AppError('Email already registered', 409);

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { name, email, passwordHash },
    });

    // Create OTP
    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 min

    await prisma.emailToken.deleteMany({
      where: { userId: user.id, type: 'EMAIL_VERIFY' },
    });

    await prisma.emailToken.create({
      data: { userId: user.id, token: otp, type: 'EMAIL_VERIFY', expiresAt },
    });

    // Send email (or log to console in dev when SMTP not configured)
    try {
      await sendVerificationEmail(email, name, otp);
    } catch (err) {
      if (process.env.NODE_ENV === 'production') { await prisma.user.delete({where:{id:user.id}}); throw new AppError('Email delivery unavailable. Please retry later.', 503); }
    }

    // Always log OTP in development so you can verify without real SMTP
    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n📧 [DEV] Verification OTP for ${email}: \x1b[33m${otp}\x1b[0m\n`);
    }

    // Create welcome notification
    await prisma.notification.create({
      data: {
        userId: user.id,
        type: 'welcome',
        title: 'Welcome to Aura!',
        body: 'Start by building your resume or analyzing your code.',
      },
    });

    const devNote = process.env.NODE_ENV !== 'production' ? ' (Check server console for OTP in dev mode)' : '';
    res.status(201).json({
      success: true,
      message: `Account created. Check your email for the verification code.${devNote}`,
      email,
    });
  } catch (err) {
    next(err);
  }
}

// ─── Verify OTP ────────────────────────────────────────────────────
export async function verifyOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, otp } = z.object({
      email: z.string().email(),
      otp: z.string().length(6),
    }).parse(req.body);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new AppError('User not found', 404);

    const tokenRecord = await prisma.emailToken.findFirst({
      where: { userId: user.id, token: otp, type: 'EMAIL_VERIFY' },
    });

    if (!tokenRecord) throw new AppError('Invalid verification code', 400);
    if (tokenRecord.expiresAt < new Date()) throw new AppError('Code expired. Request a new one.', 400);

    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { isVerified: true } }),
      prisma.emailToken.deleteMany({ where: { userId: user.id, type: 'EMAIL_VERIFY' } }),
    ]);

    const payload = { userId: user.id, email: user.email, role: user.role };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    await setRefreshToken(user.id, refreshToken, REFRESH_TTL);
    setRefreshCookie(res, refreshToken);

    res.json({
      success: true,
      accessToken,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, avatarUrl: user.avatarUrl },
    });
  } catch (err) {
    next(err);
  }
}

// ─── Resend OTP ────────────────────────────────────────────────────
export async function resendOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new AppError('User not found', 404);
    if (user.isVerified) throw new AppError('Email already verified', 400);

    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.emailToken.deleteMany({ where: { userId: user.id, type: 'EMAIL_VERIFY' } });
    await prisma.emailToken.create({
      data: { userId: user.id, token: otp, type: 'EMAIL_VERIFY', expiresAt },
    });

    await sendVerificationEmail(email, user.name, otp);
    res.json({ success: true, message: 'Verification code resent' });
  } catch (err) {
    next(err);
  }
}

// ─── Login ─────────────────────────────────────────────────────────
export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = z.object({
      email: z.string().email(),
      password: z.string(),
    }).parse(req.body);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) throw new AppError('Invalid email or password', 401);

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) throw new AppError('Invalid email or password', 401);

    if (user.isBanned) throw new AppError('Your account has been suspended. Contact support.', 403);
    if (!user.isVerified) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email first',
        requiresVerification: true,
        email,
      });
    }



    const payload = { userId: user.id, email: user.email, role: user.role };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    await setRefreshToken(user.id, refreshToken, REFRESH_TTL);
    setRefreshCookie(res, refreshToken);

    res.json({
      success: true,
      accessToken,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, avatarUrl: user.avatarUrl },
    });
  } catch (err) {
    next(err);
  }
}

// ─── Logout ────────────────────────────────────────────────────────
export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const refreshToken = req.cookies?.refreshToken;
    if (refreshToken) {
      try {
        const payload = verifyRefreshToken(refreshToken);
        await deleteRefreshToken(payload.userId, refreshToken);
      } catch {}
    }

    res.clearCookie('refreshToken', { path: '/' });
    res.json({ success: true, message: 'Logged out' });
  } catch (err) {
    next(err);
  }
}

// ─── Refresh ───────────────────────────────────────────────────────
export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const refreshToken = req.cookies?.refreshToken;
    if (!refreshToken) {
      return res.status(200).json({ success: false, message: 'No refresh token' });
    }

    // Verify JWT signature first — throws if invalid/expired
    let payload: ReturnType<typeof verifyRefreshToken>;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      return res.status(200).json({ success: false, message: 'Invalid or expired refresh token' });
    }

    // Validate against Redis (token revocation check).
    // If Redis is unavailable (e.g. dev environment), skip this check
    // and rely solely on the JWT signature.
    try {
      const valid = await validateRefreshToken(payload.userId, refreshToken);
      if (!valid) return res.status(200).json({ success: false, message: 'Refresh token has been revoked' });
    } catch (redisErr) {
      // Only swallow connection errors — re-throw explicit AppErrors (revoked tokens)
      if (redisErr instanceof AppError) return res.status(200).json({ success: false, message: redisErr.message });
      if (process.env.NODE_ENV === 'production') return res.status(503).json({success:false,message:'Session service unavailable'});
    }

    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user) return res.status(200).json({ success: false, message: 'User not found' });
    if (user.isBanned) return res.status(200).json({ success: false, message: 'Your account has been suspended' });

    const newPayload = { userId: user.id, email: user.email, role: user.role };
    const accessToken = signAccessToken(newPayload);

    res.json({
      success: true,
      accessToken,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, avatarUrl: user.avatarUrl },
    });
  } catch (err) {
    next(err);
  }
}

// ─── Forgot Password (OTP) ────────────────────────────────────────
export async function forgotPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);

    const user = await prisma.user.findUnique({ where: { email } });
    // Always return success to prevent email enumeration
    if (!user) return res.json({ success: true, message: 'If that email exists, a reset OTP was sent.' });

    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    await prisma.emailToken.deleteMany({ where: { userId: user.id, type: 'PASSWORD_RESET' } });
    await prisma.emailToken.create({
      data: { userId: user.id, token: otp, type: 'PASSWORD_RESET', expiresAt },
    });

    try {
      await sendPasswordResetOtpEmail(email, user.name, otp);
    } catch (err) {
      if (process.env.NODE_ENV === 'production') throw new AppError('Email delivery unavailable. Please retry later.', 503);
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n🔑 [DEV] Password reset OTP for ${email}: \x1b[33m${otp}\x1b[0m\n`);
    }

    res.json({ success: true, message: 'If that email exists, a reset OTP was sent.' });
  } catch (err) {
    next(err);
  }
}

// ─── Verify Password Reset OTP ────────────────────────────────────
export async function verifyPasswordResetOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, otp } = z.object({
      email: z.string().email(),
      otp: z.string().length(6),
    }).parse(req.body);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new AppError('Invalid OTP', 400);

    const tokenRecord = await prisma.emailToken.findFirst({
      where: { userId: user.id, token: otp, type: 'PASSWORD_RESET' },
    });

    if (!tokenRecord) throw new AppError('Invalid or expired OTP', 400);
    if (tokenRecord.expiresAt < new Date()) throw new AppError('OTP has expired. Request a new one.', 400);

    // Generate a secure short-lived reset token to exchange for password change
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Replace the OTP with the secure token
    await prisma.emailToken.update({
      where: { id: tokenRecord.id },
      data: { token: resetToken, expiresAt: resetExpiresAt },
    });

    res.json({ success: true, resetToken });
  } catch (err) {
    next(err);
  }
}

// ─── Reset Password ────────────────────────────────────────────────
export async function resetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { token, newPassword } = z.object({
      token: z.string().regex(/^[a-f0-9]{64}$/),
      newPassword: z.string()
        .min(8)
        .regex(/[A-Z]/).regex(/[0-9]/).regex(/[^a-zA-Z0-9]/),
    }).parse(req.body);

    const tokenRecord = await prisma.emailToken.findUnique({ where: { token } });
    if (!tokenRecord || tokenRecord.type !== 'PASSWORD_RESET') throw new AppError('Invalid reset token', 400);
    if (tokenRecord.expiresAt < new Date()) throw new AppError('Reset token expired. Please restart the forgot password flow.', 400);

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await prisma.$transaction([
      prisma.user.update({ where: { id: tokenRecord.userId }, data: { passwordHash } }),
      prisma.emailToken.delete({ where: { id: tokenRecord.id } }),
    ]);

    res.json({ success: true, message: 'Password reset successful. You can now sign in.' });
  } catch (err) {
    next(err);
  }
}

// ─── Get Me ────────────────────────────────────────────────────────
export async function getMe(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { id: true, name: true, email: true, role: true, avatarUrl: true, isVerified: true, createdAt: true },
    });
    if (!user) throw new AppError('User not found', 404);

    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
}

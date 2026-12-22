import { Router } from 'express';
import * as AuthController from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';
import { loginRateLimit, registerRateLimit, forgotPasswordRateLimit } from '../middleware/rateLimit.middleware';

const router = Router();

router.post('/register', registerRateLimit, AuthController.register);
router.post('/login', loginRateLimit, AuthController.login);
router.post('/logout', AuthController.logout);
router.post('/refresh', AuthController.refresh);
router.post('/verify-otp', forgotPasswordRateLimit, AuthController.verifyOtp);
router.post('/resend-otp', forgotPasswordRateLimit, AuthController.resendOtp);
router.post('/forgot-password', forgotPasswordRateLimit, AuthController.forgotPassword);
router.post('/verify-password-otp', forgotPasswordRateLimit, AuthController.verifyPasswordResetOtp);
router.post('/reset-password', forgotPasswordRateLimit, AuthController.resetPassword);
router.get('/me', authenticate, AuthController.getMe);

export default router;

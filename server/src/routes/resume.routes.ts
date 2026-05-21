import { Router } from 'express';
import * as ResumeController from '../controllers/resume.controller';
import { authenticate } from '../middleware/auth.middleware';
import { uploadResume, uploadHtmlTemplate } from '../middleware/upload.middleware';
import { resumeAnalyzeRateLimit } from '../middleware/rateLimit.middleware';

const router = Router();

// ─── Public ────────────────────────────────────────────────────────
router.get('/resume/share/:token', ResumeController.getSharedResume);

// ─── Protected ─────────────────────────────────────────────────────
router.get('/templates', authenticate, ResumeController.getTemplates);

// Upload & analyze existing resume
router.post('/resume/analyze-upload', authenticate, resumeAnalyzeRateLimit, uploadResume.single('resumeFile'), ResumeController.analyzeUpload);

// ATS score from raw form data (no saved resume needed)
router.post('/resume/ats-check', authenticate, ResumeController.atsCheckRaw);

// Custom template feature
router.post('/resume/custom-template/analyze', authenticate, uploadHtmlTemplate.single('templateFile'), ResumeController.analyzeCustomTemplateFn);
router.post('/resume/custom-template/chat',    authenticate, ResumeController.customTemplateChatFn);
router.post('/resume/custom-template/export',  authenticate, ResumeController.exportCustomTemplate);

// CRUD
router.post('/resume',              authenticate, ResumeController.createResume);
router.get('/resume/:id',           authenticate, ResumeController.getResume);
router.patch('/resume/:id',         authenticate, ResumeController.updateResume);
router.delete('/resume/:id',        authenticate, ResumeController.deleteResume);

// Resume actions
router.post('/resume/:id/export',   authenticate, ResumeController.exportResume);
router.post('/resume/:id/share',    authenticate, ResumeController.shareResume);
router.get('/resume/:id/ats',       authenticate, ResumeController.getATSScore);
router.post('/resume/:id/chat',     authenticate, ResumeController.chatAboutResume);

export default router;

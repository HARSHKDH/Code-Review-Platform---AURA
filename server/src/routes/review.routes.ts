import { Router } from 'express';
import * as ReviewController from '../controllers/review.controller';
import { authenticate } from '../middleware/auth.middleware';
import { uploadZip } from '../middleware/upload.middleware';
import { reviewSubmitRateLimit } from '../middleware/rateLimit.middleware';

const router = Router();

router.post('/review/submit', authenticate, reviewSubmitRateLimit, uploadZip.single('zipFile'), ReviewController.submitReview);
router.get('/reviews', authenticate, ReviewController.listReviews);
router.get('/review/:id', authenticate, ReviewController.getReview);
router.get('/review/:id/status', authenticate, ReviewController.getReviewStatus);
router.post('/review/:id/resubmit', authenticate, reviewSubmitRateLimit, uploadZip.single('zipFile'), ReviewController.resubmitReview);
router.delete('/review/:id', authenticate, ReviewController.deleteReview);
router.post('/review/:id/export-pdf', authenticate, ReviewController.exportReviewPdf);
router.patch('/finding/:id/toggle-fixed', authenticate, ReviewController.toggleFinding);

export default router;

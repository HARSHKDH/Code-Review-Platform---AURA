import { Router } from 'express';
import * as AdminController from '../controllers/admin.controller';
import { authenticate, requireAdmin } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/stats', AdminController.getStats);
router.get('/users', AdminController.listUsers);
router.patch('/user/:id/ban', AdminController.banUser);
router.patch('/user/:id/unban', AdminController.unbanUser);
router.patch('/user/:id/role', AdminController.changeRole);
router.get('/reviews', AdminController.listAllReviews);
router.delete('/review/:id', AdminController.deleteReview);
router.get('/templates', AdminController.listTemplates);
router.post('/template', AdminController.createTemplate);
router.patch('/template/:id', AdminController.updateTemplate);

export default router;

import { Router } from 'express';
import {
  getDashboardOverview,
  getDashboardAnalytics,
} from '../controllers/dashboard.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/overview', getDashboardOverview);
router.get('/analytics', getDashboardAnalytics);

export default router;

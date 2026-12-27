import { Router } from 'express';
import {
  getAdminDashboard,
  getAdminUsers,
  updateUserStatus,
} from '../controllers/admin.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requirePlatformRole } from '../middleware/rbac.middleware.js';

const router = Router();

// Platform Admin access only
router.use(authenticate, requirePlatformRole(['ADMIN']));

router.get('/dashboard', getAdminDashboard);
router.get('/users', getAdminUsers);
router.patch('/users/:userId/status', updateUserStatus);

export default router;

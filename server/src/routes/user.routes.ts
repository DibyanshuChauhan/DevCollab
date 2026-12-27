import { Router } from 'express';
import {
  getCurrentUserProfile,
  updateCurrentUserProfile,
  getUserById,
} from '../controllers/user.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { updateProfileSchema } from '../validators/auth.validator.js';

const router = Router();

router.use(authenticate);

router.get('/me', getCurrentUserProfile);
router.patch('/me', validateRequest(updateProfileSchema), updateCurrentUserProfile);
router.get('/:id', getUserById);

export default router;

import { Router } from 'express';
import {
  createReview,
  getProjectReviews,
  getReviewById,
  updateReview,
  updateReviewStatus,
  addReviewComment,
} from '../controllers/review.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import {
  requireProjectMember,
  requireProjectRole,
} from '../middleware/rbac.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createReviewSchema,
  updateReviewSchema,
  updateReviewStatusSchema,
  createReviewCommentSchema,
} from '../validators/review.validator.js';

const router = Router();

router.use(authenticate);

// Project reviews
router.post(
  '/projects/:projectId/reviews',
  requireProjectMember,
  requireProjectRole('DEVELOPER'),
  validateRequest(createReviewSchema),
  createReview
);

router.get(
  '/projects/:projectId/reviews',
  requireProjectMember,
  getProjectReviews
);

// Individual review operations
router.get('/reviews/:reviewId', getReviewById);
router.patch(
  '/reviews/:reviewId',
  validateRequest(updateReviewSchema),
  updateReview
);
router.patch(
  '/reviews/:reviewId/status',
  validateRequest(updateReviewStatusSchema),
  updateReviewStatus
);
router.post(
  '/reviews/:reviewId/comments',
  validateRequest(createReviewCommentSchema),
  addReviewComment
);

export default router;

import { Router } from 'express';
import {
  getTaskComments,
  createComment,
  updateComment,
  deleteComment,
} from '../controllers/comment.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createCommentSchema,
  updateCommentSchema,
} from '../validators/comment.validator.js';

const router = Router();

router.use(authenticate);

router.get('/tasks/:taskId/comments', getTaskComments);
router.post(
  '/tasks/:taskId/comments',
  validateRequest(createCommentSchema),
  createComment
);
router.patch(
  '/comments/:commentId',
  validateRequest(updateCommentSchema),
  updateComment
);
router.delete('/comments/:commentId', deleteComment);

export default router;

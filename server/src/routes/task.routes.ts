import { Router } from 'express';
import {
  createTask,
  getProjectTasks,
  getTaskById,
  updateTask,
  updateTaskStatus,
  deleteTask,
} from '../controllers/task.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import {
  requireProjectMember,
  requireProjectRole,
} from '../middleware/rbac.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from '../validators/task.validator.js';

const router = Router();

router.use(authenticate);

// Project tasks endpoints
router.post(
  '/projects/:projectId/tasks',
  requireProjectMember,
  requireProjectRole('DEVELOPER'),
  validateRequest(createTaskSchema),
  createTask
);

router.get(
  '/projects/:projectId/tasks',
  requireProjectMember,
  getProjectTasks
);

// Individual task endpoints
router.get('/tasks/:taskId', getTaskById);
router.patch(
  '/tasks/:taskId',
  validateRequest(updateTaskSchema),
  updateTask
);
router.patch(
  '/tasks/:taskId/status',
  validateRequest(updateTaskStatusSchema),
  updateTaskStatus
);
router.delete('/tasks/:taskId', deleteTask);

export default router;

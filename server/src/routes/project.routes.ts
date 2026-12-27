import { Router } from 'express';
import {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  archiveProject,
  unarchiveProject,
  deleteProject,
} from '../controllers/project.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import {
  requireProjectMember,
  requireProjectRole,
} from '../middleware/rbac.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createProjectSchema,
  updateProjectSchema,
} from '../validators/project.validator.js';

const router = Router();

router.use(authenticate);

router.post('/', validateRequest(createProjectSchema), createProject);
router.get('/', getProjects);
router.get('/:projectId', requireProjectMember, getProjectById);
router.patch(
  '/:projectId',
  requireProjectMember,
  requireProjectRole('MAINTAINER'),
  validateRequest(updateProjectSchema),
  updateProject
);
router.post(
  '/:projectId/archive',
  requireProjectMember,
  requireProjectRole('OWNER'),
  archiveProject
);
router.post(
  '/:projectId/unarchive',
  requireProjectMember,
  requireProjectRole('OWNER'),
  unarchiveProject
);
router.delete(
  '/:projectId',
  requireProjectMember,
  requireProjectRole('OWNER'),
  deleteProject
);

export default router;

import { Router } from 'express';
import {
  getProjectMembers,
  createInvitation,
  getProjectInvitations,
  revokeInvitation,
  acceptInvitation,
  updateMemberRole,
  removeMember,
} from '../controllers/team.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import {
  requireProjectMember,
  requireProjectRole,
} from '../middleware/rbac.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createInvitationSchema,
  acceptInvitationSchema,
  updateMemberRoleSchema,
} from '../validators/project.validator.js';

const router = Router();

router.use(authenticate);

// Public invitation acceptance
router.post('/invitations/accept', validateRequest(acceptInvitationSchema), acceptInvitation);

// Project team management endpoints
router.get(
  '/projects/:projectId/members',
  requireProjectMember,
  getProjectMembers
);

router.post(
  '/projects/:projectId/invitations',
  requireProjectMember,
  requireProjectRole('MAINTAINER'),
  validateRequest(createInvitationSchema),
  createInvitation
);

router.get(
  '/projects/:projectId/invitations',
  requireProjectMember,
  requireProjectRole('MAINTAINER'),
  getProjectInvitations
);

router.delete(
  '/projects/:projectId/invitations/:invitationId',
  requireProjectMember,
  requireProjectRole('MAINTAINER'),
  revokeInvitation
);

router.patch(
  '/projects/:projectId/members/:memberId',
  requireProjectMember,
  requireProjectRole('OWNER'),
  validateRequest(updateMemberRoleSchema),
  updateMemberRole
);

router.delete(
  '/projects/:projectId/members/:memberId',
  requireProjectMember,
  requireProjectRole('OWNER'),
  removeMember
);

export default router;

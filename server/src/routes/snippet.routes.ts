import { Router } from 'express';
import {
  createSnippet,
  getProjectSnippets,
  getSnippetById,
  updateSnippet,
  deleteSnippet,
} from '../controllers/snippet.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import {
  requireProjectMember,
  requireProjectRole,
} from '../middleware/rbac.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createSnippetSchema,
  updateSnippetSchema,
} from '../validators/snippet.validator.js';

const router = Router();

router.use(authenticate);

router.post(
  '/projects/:projectId/snippets',
  requireProjectMember,
  requireProjectRole('DEVELOPER'),
  validateRequest(createSnippetSchema),
  createSnippet
);

router.get(
  '/projects/:projectId/snippets',
  requireProjectMember,
  getProjectSnippets
);

router.get('/snippets/:snippetId', getSnippetById);
router.patch(
  '/snippets/:snippetId',
  validateRequest(updateSnippetSchema),
  updateSnippet
);
router.delete('/snippets/:snippetId', deleteSnippet);

export default router;

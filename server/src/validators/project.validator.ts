import { z } from 'zod';

export const createProjectSchema = z.object({
  name: z
    .string()
    .min(2, 'Project name must be at least 2 characters')
    .max(80, 'Project name cannot exceed 80 characters')
    .trim(),
  description: z.string().max(1000).optional().default(''),
  repositoryUrl: z.string().url('Invalid repository URL').or(z.literal('')).optional().default(''),
  visibility: z.enum(['PRIVATE', 'PUBLIC']).optional().default('PRIVATE'),
  status: z.enum(['ACTIVE', 'ARCHIVED', 'COMPLETED']).optional().default('ACTIVE'),
});

export const updateProjectSchema = z.object({
  name: z.string().min(2).max(80).trim().optional(),
  description: z.string().max(1000).optional(),
  repositoryUrl: z.string().url('Invalid repository URL').or(z.literal('')).optional(),
  visibility: z.enum(['PRIVATE', 'PUBLIC']).optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED', 'COMPLETED']).optional(),
});

export const createInvitationSchema = z.object({
  email: z.string().email('Invalid email address').toLowerCase().trim(),
  role: z.enum(['OWNER', 'MAINTAINER', 'DEVELOPER', 'VIEWER']).default('DEVELOPER'),
});

export const acceptInvitationSchema = z.object({
  token: z.string().min(1, 'Invitation token is required'),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(['OWNER', 'MAINTAINER', 'DEVELOPER', 'VIEWER']),
});

import { z } from 'zod';

export const createReviewSchema = z.object({
  title: z
    .string()
    .min(1, 'Review title is required')
    .max(150, 'Title cannot exceed 150 characters')
    .trim(),
  description: z.string().max(3000).optional().default(''),
  taskId: z.string().nullable().optional(),
  sourceBranch: z.string().min(1, 'Source branch is required').trim(),
  targetBranch: z.string().min(1, 'Target branch is required').trim().default('main'),
  repositoryUrl: z.string().url('Invalid URL').or(z.literal('')).optional().default(''),
  codeDiff: z.string().optional().default(''),
  reviewerId: z.string().nullable().optional(),
});

export const updateReviewSchema = z.object({
  title: z.string().min(1).max(150).trim().optional(),
  description: z.string().max(3000).optional(),
  sourceBranch: z.string().min(1).trim().optional(),
  targetBranch: z.string().min(1).trim().optional(),
  repositoryUrl: z.string().url('Invalid URL').or(z.literal('')).optional(),
  codeDiff: z.string().optional(),
  reviewerId: z.string().nullable().optional(),
});

export const createReviewCommentSchema = z.object({
  content: z.string().min(1, 'Comment cannot be empty').max(2000).trim(),
  filePath: z.string().optional().default(''),
  lineNumber: z.number().nullable().optional(),
});

export const updateReviewStatusSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'CHANGES_REQUESTED']),
  comment: z.string().optional(),
});

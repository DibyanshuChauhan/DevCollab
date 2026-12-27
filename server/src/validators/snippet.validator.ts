import { z } from 'zod';

export const createSnippetSchema = z.object({
  title: z
    .string()
    .min(1, 'Snippet title is required')
    .max(100, 'Title cannot exceed 100 characters')
    .trim(),
  description: z.string().max(1000).optional().default(''),
  language: z.string().min(1, 'Language is required').toLowerCase().trim(),
  code: z.string().min(1, 'Code is required').max(50000, 'Code snippet is too large'),
});

export const updateSnippetSchema = z.object({
  title: z.string().min(1).max(100).trim().optional(),
  description: z.string().max(1000).optional(),
  language: z.string().min(1).toLowerCase().trim().optional(),
  code: z.string().min(1).max(50000).optional(),
});

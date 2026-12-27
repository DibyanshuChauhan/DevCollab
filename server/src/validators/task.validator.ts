import { z } from 'zod';

export const createTaskSchema = z.object({
  title: z
    .string()
    .min(1, 'Task title is required')
    .max(150, 'Title cannot exceed 150 characters')
    .trim(),
  description: z.string().max(3000).optional().default(''),
  assigneeId: z.string().nullable().optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']).default('TODO'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  labels: z.array(z.string()).optional().default([]),
  dueDate: z.string().datetime().nullable().optional(),
  position: z.number().optional().default(0),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1).max(150).trim().optional(),
  description: z.string().max(3000).optional(),
  assigneeId: z.string().nullable().optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  labels: z.array(z.string()).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  position: z.number().optional(),
});

export const updateTaskStatusSchema = z.object({
  status: z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']),
  position: z.number().optional().default(0),
});

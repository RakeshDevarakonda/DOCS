import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const demoSwitchSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const createDocumentSchema = z.object({
  title: z.string().trim().min(1, 'Title cannot be empty').max(120).optional(),
  contentHtml: z.string().max(1_000_000).optional(),
});

export const updateDocumentSchema = z
  .object({
    title: z.string().trim().min(1, 'Title cannot be empty').max(120).optional(),
    contentHtml: z.string().max(1_000_000).optional(),
  })
  .refine((data) => data.title !== undefined || data.contentHtml !== undefined, {
    message: 'At least one of title or contentHtml must be provided',
  });

export const shareDocumentSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  role: z.enum(['viewer', 'editor']).default('editor'),
});

export const updateShareSchema = z.object({
  role: z.enum(['viewer', 'editor']),
});

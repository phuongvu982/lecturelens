import { z } from 'zod';

export const adminUserIdParamsSchema = z.object({
  id: z.coerce.number().int().positive('ID người dùng phải là số nguyên dương'),
});

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  q: z.string().trim().max(100).optional().default(''),
  role: z.enum(['all', 'user', 'admin']).optional().default('all'),
  status: z.enum(['all', 'active', 'locked']).optional().default('all'),
  sort: z.enum(['created_at_desc', 'created_at_asc', 'name_asc', 'email_asc']).optional().default('created_at_desc'),
});

export const updateUserStatusSchema = z.object({
  is_active: z.boolean(),
});

export const updateUserQuotaSchema = z.object({
  ai_daily_limit: z.coerce.number().int().min(0, 'Hạn mức tối thiểu là 0').max(100, 'Hạn mức tối đa là 100'),
});

import { z } from 'zod';

export const tagIdParamsSchema = z.object({
  id: z.coerce.number().int().positive('ID thẻ phải là số nguyên dương'),
});

export const listTagsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  q: z.string().trim().max(60).optional().default(''),
  sort: z.enum(['name_asc', 'name_desc', 'created_at_desc']).optional().default('name_asc'),
});

export const createTagSchema = z.object({
  name: z.string().trim().min(1, 'Tên thẻ không được để trống').max(60, 'Tên thẻ tối đa 60 ký tự'),
});

export const updateTagSchema = createTagSchema;

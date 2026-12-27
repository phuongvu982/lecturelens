import { z } from 'zod';

export const courseIdParamsSchema = z.object({
  id: z.coerce.number().int().positive('ID môn học phải là số nguyên dương'),
});

export const listCoursesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  q: z.string().trim().max(100).optional().default(''),
  sort: z.enum(['created_at_desc', 'created_at_asc', 'title_asc', 'title_desc']).optional().default('created_at_desc'),
});

export const createCourseSchema = z.object({
  title: z.string().trim().min(1, 'Tên môn học không được để trống').max(200, 'Tên môn học tối đa 200 ký tự'),
  description: z.string().trim().max(2000, 'Mô tả tối đa 2000 ký tự').optional().default(''),
});

export const updateCourseSchema = createCourseSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Cần ít nhất một trường để cập nhật' });

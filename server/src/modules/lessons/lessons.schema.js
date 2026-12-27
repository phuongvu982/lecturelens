import { z } from 'zod';

export const courseIdParamsSchema = z.object({
  courseId: z.coerce.number().int().positive('ID môn học phải là số nguyên dương'),
});

export const lessonIdParamsSchema = z.object({
  id: z.coerce.number().int().positive('ID buổi học phải là số nguyên dương'),
});

export const listLessonsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  q: z.string().trim().max(100).optional().default(''),
  sort: z.enum(['created_at_desc', 'created_at_asc', 'title_asc', 'title_desc']).optional().default('created_at_desc'),
});

export const createLessonSchema = z.object({
  title: z.string().trim().min(1, 'Tiêu đề buổi học không được để trống').max(200, 'Tiêu đề tối đa 200 ký tự'),
  youtube_url: z.string().trim().min(1, 'Link YouTube không được để trống').max(500, 'Link YouTube tối đa 500 ký tự'),
});

export const updateLessonSchema = createLessonSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Cần ít nhất một trường để cập nhật (chỉ sửa tiêu đề hoặc link YouTube)' });

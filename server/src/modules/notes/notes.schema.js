import { z } from 'zod';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const CATEGORIES = ['key_point', 'demo_step', 'reminder_deadline', 'terminology'];
export const REVIEW_STATUSES = ['draft', 'approved', 'rejected'];
export const MASTERY_STATUSES = ['new', 'fuzzy', 'mastered'];

export const noteIdParamsSchema = z.object({
  id: z.coerce.number().int().positive('ID ghi chú phải là số nguyên dương'),
});

export const lessonIdParamsSchema = z.object({
  id: z.coerce.number().int().positive('ID buổi học phải là số nguyên dương'),
});

export const listNotesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional().default(''),
  course_id: z.coerce.number().int().positive().optional(),
  lesson_id: z.coerce.number().int().positive().optional(),
  category: z.enum(['all', ...CATEGORIES]).optional().default('all'),
  review_status: z.enum(['all', ...REVIEW_STATUSES]).optional().default('all'),
  mastery_status: z.enum(['all', ...MASTERY_STATUSES]).optional().default('all'),
  tag_id: z.coerce.number().int().positive().optional(),
  is_done: z.enum(['all', 'true', 'false']).optional().default('all'),
  sort: z
    .enum(['start_sec_asc', 'created_at_desc', 'created_at_asc', 'due_date_asc', 'updated_at_desc'])
    .optional()
    .default('start_sec_asc'),
});

const nullableDateSchema = z
  .union([z.string().trim().regex(DATE_RE, 'Ngày hạn phải có định dạng YYYY-MM-DD'), z.literal(''), z.null()])
  .optional()
  .transform((v) => (v === '' || v === undefined ? null : v));

export const createNoteSchema = z.object({
  category: z.enum(CATEGORIES, { errorMap: () => ({ message: 'Nhóm ghi chú không hợp lệ' }) }),
  content: z.string().trim().min(1, 'Nội dung ghi chú không được để trống').max(2000, 'Nội dung tối đa 2000 ký tự'),
  explanation: z.string().trim().max(3000, 'Giải thích tối đa 3000 ký tự').optional().default(''),
  due_date: nullableDateSchema,
  is_done: z.boolean().optional().default(false),
  segment_ids: z
    .array(z.coerce.number().int().positive())
    .min(1, 'Mỗi ghi chú bắt buộc phải gắn ít nhất 1 đoạn transcript nguồn'),
  tag_ids: z.array(z.coerce.number().int().positive()).optional().default([]),
});

export const updateNoteSchema = z
  .object({
    category: z.enum(CATEGORIES).optional(),
    content: z.string().trim().min(1, 'Nội dung ghi chú không được để trống').max(2000).optional(),
    explanation: z.string().trim().max(3000).optional(),
    due_date: z
      .union([z.string().trim().regex(DATE_RE, 'Ngày hạn phải có định dạng YYYY-MM-DD'), z.literal(''), z.null()])
      .optional()
      .transform((v) => (v === '' ? null : v)),
    is_done: z.boolean().optional(),
    segment_ids: z
      .array(z.coerce.number().int().positive())
      .min(1, 'Ghi chú bắt buộc phải gắn ít nhất 1 đoạn transcript nguồn')
      .optional(),
    tag_ids: z.array(z.coerce.number().int().positive()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Cần ít nhất một trường để cập nhật' });

export const updateReviewStatusSchema = z.object({
  review_status: z.enum(REVIEW_STATUSES),
});

export const updateMasterySchema = z.object({
  mastery_status: z.enum(MASTERY_STATUSES),
});

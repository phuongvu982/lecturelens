import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { requireAuth } from '../../middlewares/auth.js';
import { requireActiveUser } from '../../middlewares/requireActiveUser.js';
import { requireOwnership } from '../../middlewares/requireOwnership.js';
import { aiQuota } from '../../middlewares/aiQuota.js';
import { validate } from '../../middlewares/validate.js';
import { uploadTranscript } from '../../middlewares/uploadTranscript.js';
import { lessonsController } from './lessons.controller.js';
import { notesController } from '../notes/notes.controller.js';
import { aiController } from '../ai/ai.controller.js';
import { createNoteSchema } from '../notes/notes.schema.js';
import {
  courseIdParamsSchema,
  lessonIdParamsSchema,
  listLessonsQuerySchema,
  createLessonSchema,
  updateLessonSchema,
} from './lessons.schema.js';

/** Mount tại /api/courses/:courseId/lessons */
export const courseLessonsRouter = Router({ mergeParams: true });
courseLessonsRouter.use(requireAuth, requireActiveUser);

courseLessonsRouter.get(
  '/',
  validate({ params: courseIdParamsSchema }),
  requireOwnership('course', 'courseId'),
  validate({ query: listLessonsQuerySchema }),
  asyncHandler(lessonsController.listByCourse),
);

courseLessonsRouter.post(
  '/',
  validate({ params: courseIdParamsSchema }),
  requireOwnership('course', 'courseId'),
  uploadTranscript,
  validate({ body: createLessonSchema }),
  asyncHandler(lessonsController.create),
);

/** Mount tại /api/lessons */
export const lessonsRouter = Router();
lessonsRouter.use(requireAuth, requireActiveUser);

lessonsRouter.get(
  '/:id',
  validate({ params: lessonIdParamsSchema }),
  requireOwnership('lesson'),
  asyncHandler(lessonsController.getDetail),
);

lessonsRouter.patch(
  '/:id',
  validate({ params: lessonIdParamsSchema }),
  requireOwnership('lesson'),
  validate({ body: updateLessonSchema }),
  asyncHandler(lessonsController.update),
);

lessonsRouter.delete(
  '/:id',
  validate({ params: lessonIdParamsSchema }),
  requireOwnership('lesson'),
  asyncHandler(lessonsController.remove),
);

// Tạo ghi chú thủ công thuộc buổi học (bắt buộc gắn ít nhất 1 đoạn transcript nguồn)
lessonsRouter.post(
  '/:id/notes',
  validate({ params: lessonIdParamsSchema }),
  requireOwnership('lesson'),
  validate({ body: createNoteSchema }),
  asyncHandler(notesController.createForLesson),
);

// Duyệt nhanh toàn bộ bản nháp của buổi học
lessonsRouter.post(
  '/:id/notes/approve-all',
  validate({ params: lessonIdParamsSchema }),
  requireOwnership('lesson'),
  asyncHandler(notesController.approveAllDrafts),
);

// AI tạo bản nháp nền (kiểm tra hạn mức + chống chạy song song bằng middleware aiQuota)
lessonsRouter.post(
  '/:id/ai-draft',
  validate({ params: lessonIdParamsSchema }),
  requireOwnership('lesson'),
  aiQuota,
  asyncHandler(aiController.startDraft),
);

// Poll trạng thái job AI mới nhất của buổi học
lessonsRouter.get(
  '/:id/ai-jobs/latest',
  validate({ params: lessonIdParamsSchema }),
  requireOwnership('lesson'),
  asyncHandler(aiController.latestJob),
);

// Xuất các ghi chú đã duyệt ra file Markdown
lessonsRouter.get(
  '/:id/export-markdown',
  validate({ params: lessonIdParamsSchema }),
  requireOwnership('lesson'),
  asyncHandler(notesController.exportMarkdown),
);

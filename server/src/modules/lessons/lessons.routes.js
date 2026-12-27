import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { requireAuth } from '../../middlewares/auth.js';
import { requireActiveUser } from '../../middlewares/requireActiveUser.js';
import { requireOwnership } from '../../middlewares/requireOwnership.js';
import { validate } from '../../middlewares/validate.js';
import { uploadTranscript } from '../../middlewares/uploadTranscript.js';
import { lessonsController } from './lessons.controller.js';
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

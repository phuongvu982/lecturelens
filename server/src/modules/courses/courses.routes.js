import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { requireAuth } from '../../middlewares/auth.js';
import { requireActiveUser } from '../../middlewares/requireActiveUser.js';
import { requireOwnership } from '../../middlewares/requireOwnership.js';
import { validate } from '../../middlewares/validate.js';
import { coursesController } from './courses.controller.js';
import {
  courseIdParamsSchema,
  listCoursesQuerySchema,
  createCourseSchema,
  updateCourseSchema,
} from './courses.schema.js';

const router = Router();
router.use(requireAuth, requireActiveUser);

router.get('/', validate({ query: listCoursesQuerySchema }), asyncHandler(coursesController.list));
router.post('/', validate({ body: createCourseSchema }), asyncHandler(coursesController.create));
router.get('/:id', validate({ params: courseIdParamsSchema }), requireOwnership('course'), asyncHandler(coursesController.get));
router.patch(
  '/:id',
  validate({ params: courseIdParamsSchema }),
  requireOwnership('course'),
  validate({ body: updateCourseSchema }),
  asyncHandler(coursesController.update),
);
router.delete('/:id', validate({ params: courseIdParamsSchema }), requireOwnership('course'), asyncHandler(coursesController.remove));

export default router;

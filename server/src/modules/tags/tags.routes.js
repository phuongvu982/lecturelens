import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { requireAuth } from '../../middlewares/auth.js';
import { requireActiveUser } from '../../middlewares/requireActiveUser.js';
import { requireOwnership } from '../../middlewares/requireOwnership.js';
import { validate } from '../../middlewares/validate.js';
import { tagsController } from './tags.controller.js';
import { tagIdParamsSchema, listTagsQuerySchema, createTagSchema, updateTagSchema } from './tags.schema.js';

const router = Router();
router.use(requireAuth, requireActiveUser);

router.get('/', validate({ query: listTagsQuerySchema }), asyncHandler(tagsController.list));
router.post('/', validate({ body: createTagSchema }), asyncHandler(tagsController.create));
router.patch(
  '/:id',
  validate({ params: tagIdParamsSchema }),
  requireOwnership('tag'),
  validate({ body: updateTagSchema }),
  asyncHandler(tagsController.update),
);
router.delete('/:id', validate({ params: tagIdParamsSchema }), requireOwnership('tag'), asyncHandler(tagsController.remove));

export default router;

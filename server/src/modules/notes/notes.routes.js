import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { requireAuth } from '../../middlewares/auth.js';
import { requireActiveUser } from '../../middlewares/requireActiveUser.js';
import { requireOwnership } from '../../middlewares/requireOwnership.js';
import { validate } from '../../middlewares/validate.js';
import { notesController } from './notes.controller.js';
import {
  noteIdParamsSchema,
  listNotesQuerySchema,
  updateNoteSchema,
  updateReviewStatusSchema,
  updateMasterySchema,
} from './notes.schema.js';

const router = Router();
router.use(requireAuth, requireActiveUser);

router.get('/', validate({ query: listNotesQuerySchema }), asyncHandler(notesController.list));
router.get('/:id', validate({ params: noteIdParamsSchema }), requireOwnership('note'), asyncHandler(notesController.get));
router.patch(
  '/:id',
  validate({ params: noteIdParamsSchema }),
  requireOwnership('note'),
  validate({ body: updateNoteSchema }),
  asyncHandler(notesController.update),
);
router.patch(
  '/:id/review-status',
  validate({ params: noteIdParamsSchema }),
  requireOwnership('note'),
  validate({ body: updateReviewStatusSchema }),
  asyncHandler(notesController.updateReviewStatus),
);
router.patch(
  '/:id/mastery',
  validate({ params: noteIdParamsSchema }),
  requireOwnership('note'),
  validate({ body: updateMasterySchema }),
  asyncHandler(notesController.updateMastery),
);
router.get(
  '/:id/review-logs',
  validate({ params: noteIdParamsSchema }),
  requireOwnership('note'),
  asyncHandler(notesController.listReviewLogs),
);
router.delete('/:id', validate({ params: noteIdParamsSchema }), requireOwnership('note'), asyncHandler(notesController.remove));

export default router;

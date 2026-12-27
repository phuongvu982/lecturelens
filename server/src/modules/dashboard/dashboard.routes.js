import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { requireAuth } from '../../middlewares/auth.js';
import { requireActiveUser } from '../../middlewares/requireActiveUser.js';
import { dashboardController } from './dashboard.controller.js';

const router = Router();
router.use(requireAuth, requireActiveUser);

router.get('/summary', asyncHandler(dashboardController.getSummary));

export default router;

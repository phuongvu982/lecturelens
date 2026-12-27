import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { requireAuth } from '../../middlewares/auth.js';
import { requireActiveUser } from '../../middlewares/requireActiveUser.js';
import { requireRole } from '../../middlewares/requireRole.js';
import { validate } from '../../middlewares/validate.js';
import { adminController } from './admin.controller.js';
import {
  adminUserIdParamsSchema,
  listUsersQuerySchema,
  updateUserStatusSchema,
  updateUserQuotaSchema,
} from './admin.schema.js';

const router = Router();

// Thứ tự middleware: xác thực -> kiểm tra tài khoản hoạt động -> phân quyền admin
router.use(requireAuth, requireActiveUser, requireRole('admin'));

router.get('/stats', asyncHandler(adminController.getStats));
router.get('/users', validate({ query: listUsersQuerySchema }), asyncHandler(adminController.listUsers));
router.patch(
  '/users/:id/status',
  validate({ params: adminUserIdParamsSchema, body: updateUserStatusSchema }),
  asyncHandler(adminController.updateUserStatus),
);
router.patch(
  '/users/:id/quota',
  validate({ params: adminUserIdParamsSchema, body: updateUserQuotaSchema }),
  asyncHandler(adminController.updateUserQuota),
);

export default router;

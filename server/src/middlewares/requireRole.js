import { AppError } from '../utils/AppError.js';

/**
 * Kiểm tra vai trò người dùng (gắn sau requireAuth + requireActiveUser).
 * @param  {...string} roles
 */
export function requireRole(...roles) {
  const allowed = new Set(roles);
  return (req, _res, next) => {
    if (!req.user?.role || !allowed.has(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này'));
    }
    next();
  };
}

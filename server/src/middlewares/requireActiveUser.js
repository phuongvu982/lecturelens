import { AppError } from '../utils/AppError.js';
import { usersRepository } from '../modules/users/users.repository.js';

/**
 * Kiểm tra tài khoản còn tồn tại và đang hoạt động (chưa bị khóa),
 * đồng thời gắn đầy đủ role & aiDailyLimit mới nhất vào req.user.
 */
export async function requireActiveUser(req, _res, next) {
  try {
    const user = await usersRepository.findById(req.user?.id);
    if (!user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Tài khoản không còn tồn tại'));
    }
    if (!user.is_active) {
      return next(new AppError(403, 'ACCOUNT_LOCKED', 'Tài khoản của bạn đã bị khóa bởi quản trị viên'));
    }
    req.user = {
      id: Number(user.id),
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: Boolean(user.is_active),
      aiDailyLimit: Number(user.ai_daily_limit),
    };
    next();
  } catch (err) {
    next(err);
  }
}

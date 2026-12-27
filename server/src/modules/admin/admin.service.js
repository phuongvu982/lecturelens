import { AppError } from '../../utils/AppError.js';
import { adminRepository } from './admin.repository.js';

export const adminService = {
  async listUsers(queryParams) {
    const { data, total } = await adminRepository.listUsers(queryParams);
    return { data, page: queryParams.page, limit: queryParams.limit, total };
  },

  async updateUserStatus(adminId, targetUserId, { is_active }) {
    if (Number(adminId) === Number(targetUserId) && !is_active) {
      throw new AppError(400, 'CANNOT_LOCK_SELF', 'Quản trị viên không thể tự khóa tài khoản của chính mình');
    }
    const existing = await adminRepository.findUserById(targetUserId);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy người dùng');
    await adminRepository.updateUserStatus(targetUserId, is_active);
    return adminRepository.findUserById(targetUserId);
  },

  async updateUserQuota(targetUserId, { ai_daily_limit }) {
    const existing = await adminRepository.findUserById(targetUserId);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy người dùng');
    await adminRepository.updateUserQuota(targetUserId, ai_daily_limit);
    return adminRepository.findUserById(targetUserId);
  },

  async getStats() {
    return adminRepository.getSystemStats();
  },
};

import { query } from '../config/db.js';
import { AppError } from '../utils/AppError.js';

/**
 * Kiểm soát lượt gọi AI:
 * 1) Mỗi buổi học chỉ chạy 1 lượt AI tại một thời điểm (409).
 * 2) Hạn mức lượt/ngày/user tính theo ngày UTC (429).
 * Gắn sau requireAuth -> requireActiveUser -> validate(params) -> requireOwnership('lesson').
 */
export async function aiQuota(req, _res, next) {
  try {
    const lessonId = Number(req.params.id);
    const userId = Number(req.user.id);
    const limit = Number(req.user.aiDailyLimit);

    const running = await query(
      "SELECT id FROM ai_jobs WHERE lesson_id = ? AND status = 'running' LIMIT 1",
      [lessonId],
    );
    if (running.length > 0) {
      return next(new AppError(409, 'AI_JOB_IN_PROGRESS', 'Buổi học này đang có một lượt tạo bản nháp AI chạy nền'));
    }

    const [{ used }] = await query(
      `SELECT COUNT(*) AS used
       FROM ai_jobs
       WHERE user_id = ?
         AND status IN ('running', 'succeeded')
         AND DATE(created_at) = UTC_DATE()`,
      [userId],
    );

    if (Number(used) >= limit) {
      return next(
        new AppError(
          429,
          'AI_QUOTA_EXCEEDED',
          `Bạn đã dùng hết hạn mức AI hôm nay (${used}/${limit} lượt). Bạn vẫn có thể thêm ghi chú thủ công.`,
        ),
      );
    }

    req.aiQuota = { used: Number(used), limit };
    next();
  } catch (err) {
    next(err);
  }
}

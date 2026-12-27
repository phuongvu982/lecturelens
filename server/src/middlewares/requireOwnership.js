import { query } from '../config/db.js';
import { AppError } from '../utils/AppError.js';

const OWNERSHIP_QUERIES = {
  course: {
    sql: 'SELECT id, owner_id FROM courses WHERE id = ? LIMIT 1',
    notFoundMsg: 'Không tìm thấy môn học',
  },
  lesson: {
    sql: `SELECT l.id, c.owner_id
          FROM lessons l
          JOIN courses c ON c.id = l.course_id
          WHERE l.id = ? LIMIT 1`,
    notFoundMsg: 'Không tìm thấy buổi học',
  },
  note: {
    sql: `SELECT n.id, c.owner_id
          FROM notes n
          JOIN lessons l ON l.id = n.lesson_id
          JOIN courses c ON c.id = l.course_id
          WHERE n.id = ? LIMIT 1`,
    notFoundMsg: 'Không tìm thấy ghi chú',
  },
  tag: {
    sql: 'SELECT id, owner_id FROM tags WHERE id = ? LIMIT 1',
    notFoundMsg: 'Không tìm thấy thẻ',
  },
};

/**
 * Kiểm tra quyền sở hữu tài nguyên (gắn sau validate({ params })).
 * Đúng quy tắc đề tài: Admin cũng không được đọc/sửa/xóa dữ liệu học cá nhân của người dùng khác.
 * @param {'course'|'lesson'|'note'|'tag'} resourceType
 * @param {string} [paramKey='id']
 */
export function requireOwnership(resourceType, paramKey = 'id') {
  const spec = OWNERSHIP_QUERIES[resourceType];
  if (!spec) throw new Error(`requireOwnership: loại tài nguyên không hợp lệ "${resourceType}"`);

  return async (req, _res, next) => {
    try {
      const resourceId = Number(req.params[paramKey]);
      if (!Number.isSafeInteger(resourceId) || resourceId <= 0) {
        return next(new AppError(400, 'VALIDATION_ERROR', 'ID tài nguyên không hợp lệ'));
      }
      const rows = await query(spec.sql, [resourceId]);
      if (rows.length === 0) {
        return next(new AppError(404, 'NOT_FOUND', spec.notFoundMsg));
      }
      if (Number(rows[0].owner_id) !== Number(req.user.id)) {
        return next(new AppError(403, 'FORBIDDEN', 'Bạn không có quyền truy cập dữ liệu của người dùng khác'));
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

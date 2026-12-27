import { query, execute } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { withTransaction } from '../../utils/transaction.js';

function mapJob(row) {
  if (!row) return null;
  return {
    ...row,
    id: Number(row.id),
    lesson_id: Number(row.lesson_id),
    user_id: Number(row.user_id),
    generated_count: Number(row.generated_count),
    discarded_count: Number(row.discarded_count),
  };
}

export const aiRepository = {
  /**
   * Transaction khóa dòng lesson bằng FOR UPDATE để đảm bảo tuyệt đối
   * không bao giờ tạo 2 job AI chạy song song cho cùng 1 buổi học khi bấm đúp.
   */
  async createRunningJobAtomic(lessonId, userId, dailyLimit) {
    return withTransaction(async (conn) => {
      const [lessonRows] = await conn.query('SELECT id FROM lessons WHERE id = ? FOR UPDATE', [lessonId]);
      if (lessonRows.length === 0) {
        throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy buổi học');
      }

      const [runningRows] = await conn.query(
        "SELECT id FROM ai_jobs WHERE lesson_id = ? AND status = 'running' LIMIT 1",
        [lessonId],
      );
      if (runningRows.length > 0) {
        throw new AppError(409, 'AI_JOB_IN_PROGRESS', 'Buổi học này đang có một lượt tạo bản nháp AI chạy nền');
      }

      const [[{ used }]] = await conn.query(
        `SELECT COUNT(*) AS used
         FROM ai_jobs
         WHERE user_id = ?
           AND status IN ('running', 'succeeded')
           AND DATE(created_at) = UTC_DATE()`,
        [userId],
      );
      if (Number(used) >= Number(dailyLimit)) {
        throw new AppError(
          429,
          'AI_QUOTA_EXCEEDED',
          `Bạn đã dùng hết hạn mức AI hôm nay (${used}/${dailyLimit} lượt). Bạn vẫn có thể thêm ghi chú thủ công.`,
        );
      }

      const [res] = await conn.query(
        "INSERT INTO ai_jobs (lesson_id, user_id, status, started_at) VALUES (?, ?, 'running', UTC_TIMESTAMP())",
        [lessonId, userId],
      );
      const [created] = await conn.query(
        `SELECT id, lesson_id, user_id, status, generated_count, discarded_count, error_message, started_at, finished_at, created_at
         FROM ai_jobs WHERE id = ? LIMIT 1`,
        [res.insertId],
      );
      return mapJob(created[0]);
    });
  },

  /**
   * Transaction lưu kết quả bản nháp AI:
   * - Chỉ xóa các ghi chú AI đang ở trạng thái Nháp và CHƯA sửa (origin='ai' AND review_status='draft' AND is_edited=0).
   * - Giữ nguyên ghi chú đã duyệt, đã loại, ghi chú thủ công và bản nháp đã chỉnh sửa.
   * - Lưu các ghi chú mới (draft) kèm note_sources và cập nhật trạng thái job = succeeded.
   */
  async completeJobWithDrafts(jobId, lessonId, validNotes, discardedCount) {
    return withTransaction(async (conn) => {
      await conn.query(
        "DELETE FROM notes WHERE lesson_id = ? AND origin = 'ai' AND review_status = 'draft' AND is_edited = 0",
        [lessonId],
      );

      for (const item of validNotes) {
        const [noteRes] = await conn.query(
          `INSERT INTO notes
             (lesson_id, category, content, explanation, due_date, is_done, review_status, mastery_status, origin, is_edited)
           VALUES (?, ?, ?, ?, ?, 0, 'draft', 'new', 'ai', 0)`,
          [lessonId, item.category, item.content, item.explanation || null, item.due_date || null],
        );
        const noteId = noteRes.insertId;
        for (const segId of item.segment_ids) {
          await conn.query('INSERT INTO note_sources (note_id, segment_id) VALUES (?, ?)', [noteId, segId]);
        }
      }

      await conn.query(
        `UPDATE ai_jobs
         SET status = 'succeeded', generated_count = ?, discarded_count = ?, error_message = NULL, finished_at = UTC_TIMESTAMP()
         WHERE id = ?`,
        [validNotes.length, discardedCount, jobId],
      );
    });
  },

  async failJob(jobId, errorMessage) {
    const safeMsg = String(errorMessage || 'Lỗi khi gọi dịch vụ AI').slice(0, 1000);
    await execute(
      `UPDATE ai_jobs
       SET status = 'failed', error_message = ?, finished_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [safeMsg, jobId],
    );
  },

  async getLatestByLesson(lessonId) {
    const rows = await query(
      `SELECT id, lesson_id, user_id, status, generated_count, discarded_count,
              error_message, started_at, finished_at, created_at
       FROM ai_jobs
       WHERE lesson_id = ?
       ORDER BY id DESC
       LIMIT 1`,
      [lessonId],
    );
    return mapJob(rows[0] ?? null);
  },
};

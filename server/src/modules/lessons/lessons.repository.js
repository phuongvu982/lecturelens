import { query, execute } from '../../config/db.js';
import { withTransaction } from '../../utils/transaction.js';

const SORT_MAP = {
  created_at_desc: 'l.created_at DESC, l.id DESC',
  created_at_asc: 'l.created_at ASC, l.id ASC',
  title_asc: 'l.title ASC, l.id ASC',
  title_desc: 'l.title DESC, l.id DESC',
};

export const lessonsRepository = {
  async listByCourse(courseId, { page, limit, q, sort }) {
    const conditions = ['l.course_id = ?'];
    const params = [courseId];

    if (q) {
      conditions.push('(l.title LIKE ? OR l.transcript_filename LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const orderBy = SORT_MAP[sort] || SORT_MAP.created_at_desc;
    const offset = (page - 1) * limit;

    const [{ total }] = await query(`SELECT COUNT(*) AS total FROM lessons l ${where}`, params);
    const rows = await query(
      `SELECT
         l.id, l.course_id, l.title, l.youtube_url, l.youtube_video_id,
         l.transcript_filename, l.total_duration_sec, l.created_at, l.updated_at,
         (SELECT COUNT(*) FROM transcript_segments ts WHERE ts.lesson_id = l.id) AS segments_count,
         (SELECT COUNT(*) FROM notes n WHERE n.lesson_id = l.id AND n.review_status = 'approved') AS approved_notes_count,
         (SELECT COUNT(*) FROM notes n WHERE n.lesson_id = l.id AND n.review_status = 'draft') AS draft_notes_count,
         (SELECT COALESCE(SUM(GREATEST(1, ts.end_sec - ts.start_sec)), 0)
          FROM transcript_segments ts
          WHERE ts.lesson_id = l.id
            AND EXISTS (
              SELECT 1 FROM note_sources ns
              JOIN notes n ON n.id = ns.note_id
              WHERE ns.segment_id = ts.id AND n.review_status != 'rejected'
            )) AS covered_duration_sec
       FROM lessons l
       ${where}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    return {
      data: rows.map((r) => {
        const totalDur = Number(r.total_duration_sec || 0);
        const covDur = Number(r.covered_duration_sec || 0);
        const coveragePercent = totalDur > 0 ? Math.min(100, Math.round((covDur / totalDur) * 1000) / 10) : 0;
        return {
          id: Number(r.id),
          course_id: Number(r.course_id),
          title: r.title,
          youtube_url: r.youtube_url,
          youtube_video_id: r.youtube_video_id,
          transcript_filename: r.transcript_filename,
          total_duration_sec: totalDur,
          segments_count: Number(r.segments_count),
          approved_notes_count: Number(r.approved_notes_count),
          draft_notes_count: Number(r.draft_notes_count),
          coverage_percent: coveragePercent,
          created_at: r.created_at,
          updated_at: r.updated_at,
        };
      }),
      total: Number(total),
    };
  },

  async findById(id) {
    const rows = await query(
      `SELECT l.id, l.course_id, c.title AS course_title, l.title, l.youtube_url, l.youtube_video_id,
              l.transcript_filename, l.total_duration_sec, l.created_at, l.updated_at
       FROM lessons l
       JOIN courses c ON c.id = l.course_id
       WHERE l.id = ? LIMIT 1`,
      [id],
    );
    if (!rows[0]) return null;
    return {
      ...rows[0],
      id: Number(rows[0].id),
      course_id: Number(rows[0].course_id),
      total_duration_sec: Number(rows[0].total_duration_sec),
    };
  },

  async getSegments(lessonId) {
    return query(
      `SELECT id, lesson_id, seq_index, start_sec, end_sec, text
       FROM transcript_segments
       WHERE lesson_id = ?
       ORDER BY seq_index ASC`,
      [lessonId],
    );
  },

  async getCoveredSegmentIds(lessonId) {
    const rows = await query(
      `SELECT DISTINCT ns.segment_id
       FROM note_sources ns
       JOIN notes n ON n.id = ns.note_id
       WHERE n.lesson_id = ? AND n.review_status != 'rejected'`,
      [lessonId],
    );
    return new Set(rows.map((r) => Number(r.segment_id)));
  },

  async getLatestAiJob(lessonId) {
    const rows = await query(
      `SELECT id, lesson_id, user_id, status, generated_count, discarded_count,
              error_message, started_at, finished_at, created_at
       FROM ai_jobs
       WHERE lesson_id = ?
       ORDER BY id DESC
       LIMIT 1`,
      [lessonId],
    );
    if (!rows[0]) return null;
    return {
      ...rows[0],
      id: Number(rows[0].id),
      lesson_id: Number(rows[0].lesson_id),
      user_id: Number(rows[0].user_id),
      generated_count: Number(rows[0].generated_count),
      discarded_count: Number(rows[0].discarded_count),
    };
  },

  /**
   * Transaction: tạo buổi học + chèn toàn bộ transcript_segments cùng lúc.
   */
  async createWithSegments({ courseId, title, youtubeUrl, youtubeVideoId, transcriptFilename, totalDurationSec, segments }) {
    return withTransaction(async (conn) => {
      const [lessonRes] = await conn.query(
        `INSERT INTO lessons (course_id, title, youtube_url, youtube_video_id, transcript_filename, total_duration_sec)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [courseId, title, youtubeUrl, youtubeVideoId, transcriptFilename, totalDurationSec],
      );
      const lessonId = lessonRes.insertId;

      // Bulk insert theo từng lô 200 đoạn để an toàn với max_allowed_packet
      const BATCH_SIZE = 200;
      for (let i = 0; i < segments.length; i += BATCH_SIZE) {
        const batch = segments.slice(i, i + BATCH_SIZE);
        const placeholders = batch.map(() => '(?, ?, ?, ?, ?)').join(', ');
        const params = [];
        for (const seg of batch) {
          params.push(lessonId, seg.seqIndex, seg.startSec, seg.endSec, seg.text);
        }
        await conn.query(
          `INSERT INTO transcript_segments (lesson_id, seq_index, start_sec, end_sec, text) VALUES ${placeholders}`,
          params,
        );
      }

      return lessonId;
    });
  },

  async update(id, fields) {
    const sets = [];
    const params = [];
    if ('title' in fields) {
      sets.push('title = ?');
      params.push(fields.title);
    }
    if ('youtubeUrl' in fields) {
      sets.push('youtube_url = ?, youtube_video_id = ?');
      params.push(fields.youtubeUrl, fields.youtubeVideoId);
    }
    params.push(id);
    await execute(`UPDATE lessons SET ${sets.join(', ')} WHERE id = ?`, params);
  },

  async remove(id) {
    const res = await execute('DELETE FROM lessons WHERE id = ?', [id]);
    return res.affectedRows > 0;
  },
};

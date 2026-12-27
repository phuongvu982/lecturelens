import { query, execute } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { withTransaction } from '../../utils/transaction.js';
import { buildYouTubeTimestampUrl } from '../../utils/youtube.js';
import { formatSeconds } from '../../utils/transcriptParser.js';

const SORT_MAP = {
  start_sec_asc: 'first_start_sec ASC, n.id ASC',
  created_at_desc: 'n.created_at DESC, n.id DESC',
  created_at_asc: 'n.created_at ASC, n.id ASC',
  due_date_asc: 'n.due_date IS NULL ASC, n.due_date ASC, n.id ASC',
  updated_at_desc: 'n.updated_at DESC, n.id DESC',
};

function formatDateOnly(val) {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

async function hydrateNotes(rows) {
  if (rows.length === 0) return [];
  const noteIds = rows.map((r) => Number(r.id));
  const placeholders = noteIds.map(() => '?').join(', ');

  const [sourceRows, tagRows] = await Promise.all([
    query(
      `SELECT ns.note_id, ts.id AS segment_id, ts.seq_index, ts.start_sec, ts.end_sec, ts.text, l.youtube_video_id
       FROM note_sources ns
       JOIN transcript_segments ts ON ts.id = ns.segment_id
       JOIN lessons l ON l.id = ts.lesson_id
       WHERE ns.note_id IN (${placeholders})
       ORDER BY ts.seq_index ASC`,
      noteIds,
    ),
    query(
      `SELECT nt.note_id, t.id AS tag_id, t.name
       FROM note_tags nt
       JOIN tags t ON t.id = nt.tag_id
       WHERE nt.note_id IN (${placeholders})
       ORDER BY t.name ASC`,
      noteIds,
    ),
  ]);

  const sourcesByNote = new Map();
  for (const s of sourceRows) {
    const nid = Number(s.note_id);
    if (!sourcesByNote.has(nid)) sourcesByNote.set(nid, []);
    sourcesByNote.get(nid).push({
      segment_id: Number(s.segment_id),
      seq_index: Number(s.seq_index),
      start_sec: Number(s.start_sec),
      end_sec: Number(s.end_sec),
      timestamp_label: `${formatSeconds(s.start_sec)} - ${formatSeconds(s.end_sec)}`,
      youtube_timestamp_url: buildYouTubeTimestampUrl(s.youtube_video_id, s.start_sec),
      text: s.text,
    });
  }

  const tagsByNote = new Map();
  for (const t of tagRows) {
    const nid = Number(t.note_id);
    if (!tagsByNote.has(nid)) tagsByNote.set(nid, []);
    tagsByNote.get(nid).push({ id: Number(t.tag_id), name: t.name });
  }

  return rows.map((r) => {
    const id = Number(r.id);
    return {
      id,
      lesson_id: Number(r.lesson_id),
      lesson_title: r.lesson_title,
      course_id: Number(r.course_id),
      course_title: r.course_title,
      category: r.category,
      content: r.content,
      explanation: r.explanation || '',
      due_date: formatDateOnly(r.due_date),
      is_done: Boolean(r.is_done),
      review_status: r.review_status,
      mastery_status: r.mastery_status,
      origin: r.origin,
      is_edited: Boolean(r.is_edited),
      sources: sourcesByNote.get(id) || [],
      tags: tagsByNote.get(id) || [],
      created_at: r.created_at,
      updated_at: r.updated_at,
    };
  });
}

async function verifySegmentsBelongToLesson(conn, lessonId, segmentIds) {
  const uniqueIds = [...new Set(segmentIds.map(Number))];
  const placeholders = uniqueIds.map(() => '?').join(', ');
  const [rows] = await conn.query(
    `SELECT id FROM transcript_segments WHERE lesson_id = ? AND id IN (${placeholders})`,
    [lessonId, ...uniqueIds],
  );
  if (rows.length !== uniqueIds.length) {
    throw new AppError(400, 'INVALID_SOURCE_SEGMENTS', 'Một hoặc nhiều đoạn transcript nguồn không thuộc buổi học này');
  }
  return uniqueIds;
}

async function verifyTagsBelongToOwner(conn, ownerId, tagIds) {
  const uniqueIds = [...new Set((tagIds || []).map(Number))];
  if (uniqueIds.length === 0) return [];
  const placeholders = uniqueIds.map(() => '?').join(', ');
  const [rows] = await conn.query(
    `SELECT id FROM tags WHERE owner_id = ? AND id IN (${placeholders})`,
    [ownerId, ...uniqueIds],
  );
  if (rows.length !== uniqueIds.length) {
    throw new AppError(400, 'INVALID_TAGS', 'Một hoặc nhiều thẻ không hợp lệ hoặc không thuộc về bạn');
  }
  return uniqueIds;
}

export const notesRepository = {
  async listByOwner(ownerId, filters) {
    const { page, limit, q, course_id, lesson_id, category, review_status, mastery_status, tag_id, is_done, sort } =
      filters;
    const conditions = ['c.owner_id = ?'];
    const params = [ownerId];

    if (q) {
      conditions.push('(n.content LIKE ? OR n.explanation LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like);
    }
    if (course_id) {
      conditions.push('l.course_id = ?');
      params.push(course_id);
    }
    if (lesson_id) {
      conditions.push('n.lesson_id = ?');
      params.push(lesson_id);
    }
    if (category !== 'all') {
      conditions.push('n.category = ?');
      params.push(category);
    }
    if (review_status !== 'all') {
      conditions.push('n.review_status = ?');
      params.push(review_status);
    }
    if (mastery_status !== 'all') {
      conditions.push('n.mastery_status = ?');
      params.push(mastery_status);
    }
    if (tag_id) {
      conditions.push('EXISTS (SELECT 1 FROM note_tags nt WHERE nt.note_id = n.id AND nt.tag_id = ?)');
      params.push(tag_id);
    }
    if (is_done === 'true') {
      conditions.push('n.is_done = 1');
    } else if (is_done === 'false') {
      conditions.push('n.is_done = 0');
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const orderBy = SORT_MAP[sort] || SORT_MAP.start_sec_asc;
    const offset = (page - 1) * limit;

    const [{ total }] = await query(
      `SELECT COUNT(*) AS total
       FROM notes n
       JOIN lessons l ON l.id = n.lesson_id
       JOIN courses c ON c.id = l.course_id
       ${where}`,
      params,
    );

    const rows = await query(
      `SELECT
         n.id, n.lesson_id, l.title AS lesson_title, l.course_id, c.title AS course_title,
         n.category, n.content, n.explanation, n.due_date, n.is_done,
         n.review_status, n.mastery_status, n.origin, n.is_edited,
         n.created_at, n.updated_at,
         COALESCE(
           (SELECT MIN(ts.start_sec) FROM note_sources ns JOIN transcript_segments ts ON ts.id = ns.segment_id WHERE ns.note_id = n.id),
           0
         ) AS first_start_sec
       FROM notes n
       JOIN lessons l ON l.id = n.lesson_id
       JOIN courses c ON c.id = l.course_id
       ${where}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    const data = await hydrateNotes(rows);
    return { data, total: Number(total) };
  },

  async findRawById(id) {
    const rows = await query(
      `SELECT
         n.id, n.lesson_id, l.title AS lesson_title, l.course_id, c.title AS course_title,
         n.category, n.content, n.explanation, n.due_date, n.is_done,
         n.review_status, n.mastery_status, n.origin, n.is_edited,
         n.created_at, n.updated_at
       FROM notes n
       JOIN lessons l ON l.id = n.lesson_id
       JOIN courses c ON c.id = l.course_id
       WHERE n.id = ? LIMIT 1`,
      [id],
    );
    return rows[0] ?? null;
  },

  async findById(id) {
    const raw = await this.findRawById(id);
    if (!raw) return null;
    const [hydrated] = await hydrateNotes([raw]);
    return hydrated;
  },

  async createManual(ownerId, lessonId, { category, content, explanation, due_date, is_done, segment_ids, tag_ids }) {
    const noteId = await withTransaction(async (conn) => {
      const validSegIds = await verifySegmentsBelongToLesson(conn, lessonId, segment_ids);
      const validTagIds = await verifyTagsBelongToOwner(conn, ownerId, tag_ids);

      const [res] = await conn.query(
        `INSERT INTO notes
           (lesson_id, category, content, explanation, due_date, is_done, review_status, mastery_status, origin, is_edited)
         VALUES (?, ?, ?, ?, ?, ?, 'approved', 'new', 'manual', 0)`,
        [lessonId, category, content, explanation || null, due_date || null, is_done ? 1 : 0],
      );
      const id = res.insertId;

      for (const segId of validSegIds) {
        await conn.query('INSERT INTO note_sources (note_id, segment_id) VALUES (?, ?)', [id, segId]);
      }
      for (const tagId of validTagIds) {
        await conn.query('INSERT INTO note_tags (note_id, tag_id) VALUES (?, ?)', [id, tagId]);
      }
      return id;
    });
    return this.findById(noteId);
  },

  async updateNote(ownerId, noteId, existing, input) {
    await withTransaction(async (conn) => {
      const sets = [];
      const params = [];

      if (input.category !== undefined) {
        sets.push('category = ?');
        params.push(input.category);
      }
      if (input.content !== undefined) {
        sets.push('content = ?');
        params.push(input.content);
      }
      if (input.explanation !== undefined) {
        sets.push('explanation = ?');
        params.push(input.explanation || null);
      }
      if (input.due_date !== undefined) {
        sets.push('due_date = ?');
        params.push(input.due_date);
      }
      if (input.is_done !== undefined) {
        sets.push('is_done = ?');
        params.push(input.is_done ? 1 : 0);
      }

      // Nếu người dùng sửa bản nháp AI, đánh dấu is_edited = 1 để lần tạo AI tiếp theo không ghi đè
      if (existing.origin === 'ai' && existing.review_status === 'draft') {
        sets.push('is_edited = 1');
      }

      if (sets.length > 0) {
        params.push(noteId);
        await conn.query(`UPDATE notes SET ${sets.join(', ')} WHERE id = ?`, params);
      }

      if (input.segment_ids !== undefined) {
        const validSegIds = await verifySegmentsBelongToLesson(conn, existing.lesson_id, input.segment_ids);
        await conn.query('DELETE FROM note_sources WHERE note_id = ?', [noteId]);
        for (const segId of validSegIds) {
          await conn.query('INSERT INTO note_sources (note_id, segment_id) VALUES (?, ?)', [noteId, segId]);
        }
      }

      if (input.tag_ids !== undefined) {
        const validTagIds = await verifyTagsBelongToOwner(conn, ownerId, input.tag_ids);
        await conn.query('DELETE FROM note_tags WHERE note_id = ?', [noteId]);
        for (const tagId of validTagIds) {
          await conn.query('INSERT INTO note_tags (note_id, tag_id) VALUES (?, ?)', [noteId, tagId]);
        }
      }
    });
    return this.findById(noteId);
  },

  async updateReviewStatus(noteId, reviewStatus) {
    await execute('UPDATE notes SET review_status = ? WHERE id = ?', [reviewStatus, noteId]);
    return this.findById(noteId);
  },

  async approveAllDrafts(lessonId) {
    const res = await execute(
      "UPDATE notes SET review_status = 'approved' WHERE lesson_id = ? AND review_status = 'draft'",
      [lessonId],
    );
    return Number(res.affectedRows);
  },

  /**
   * Transaction: đổi trạng thái mức hiểu + ghi lịch sử review_logs.
   * Chỉ áp dụng cho ghi chú đã duyệt (review_status = 'approved').
   */
  async updateMasteryWithLog(noteId, userId, toStatus) {
    await withTransaction(async (conn) => {
      const [rows] = await conn.query(
        'SELECT id, review_status, mastery_status FROM notes WHERE id = ? FOR UPDATE',
        [noteId],
      );
      if (rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy ghi chú');
      const note = rows[0];
      if (note.review_status !== 'approved') {
        throw new AppError(400, 'NOTE_NOT_APPROVED', 'Chỉ có thể cập nhật mức hiểu cho ghi chú đã được duyệt');
      }
      const fromStatus = note.mastery_status;
      if (fromStatus === toStatus) return;

      await conn.query('UPDATE notes SET mastery_status = ? WHERE id = ?', [toStatus, noteId]);
      await conn.query(
        'INSERT INTO review_logs (note_id, user_id, from_status, to_status) VALUES (?, ?, ?, ?)',
        [noteId, userId, fromStatus, toStatus],
      );
    });
    return this.findById(noteId);
  },

  async listReviewLogs(noteId) {
    const rows = await query(
      `SELECT id, note_id, user_id, from_status, to_status, created_at
       FROM review_logs
       WHERE note_id = ?
       ORDER BY created_at DESC, id DESC`,
      [noteId],
    );
    return rows.map((r) => ({
      ...r,
      id: Number(r.id),
      note_id: Number(r.note_id),
      user_id: Number(r.user_id),
    }));
  },

  async remove(noteId) {
    const res = await execute('DELETE FROM notes WHERE id = ?', [noteId]);
    return res.affectedRows > 0;
  },

  async getApprovedForLesson(lessonId) {
    const rows = await query(
      `SELECT
         n.id, n.lesson_id, l.title AS lesson_title, l.course_id, c.title AS course_title,
         n.category, n.content, n.explanation, n.due_date, n.is_done,
         n.review_status, n.mastery_status, n.origin, n.is_edited,
         n.created_at, n.updated_at,
         COALESCE(
           (SELECT MIN(ts.start_sec) FROM note_sources ns JOIN transcript_segments ts ON ts.id = ns.segment_id WHERE ns.note_id = n.id),
           0
         ) AS first_start_sec
       FROM notes n
       JOIN lessons l ON l.id = n.lesson_id
       JOIN courses c ON c.id = l.course_id
       WHERE n.lesson_id = ? AND n.review_status = 'approved'
       ORDER BY first_start_sec ASC, n.id ASC`,
      [lessonId],
    );
    return hydrateNotes(rows);
  },
};

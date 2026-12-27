import { query, execute } from '../../config/db.js';

const SORT_MAP = {
  created_at_desc: 'c.created_at DESC, c.id DESC',
  created_at_asc: 'c.created_at ASC, c.id ASC',
  title_asc: 'c.title ASC, c.id ASC',
  title_desc: 'c.title DESC, c.id DESC',
};

export const coursesRepository = {
  async listByOwner(ownerId, { page, limit, q, sort }) {
    const conditions = ['c.owner_id = ?'];
    const params = [ownerId];

    if (q) {
      conditions.push('(c.title LIKE ? OR c.description LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const orderBy = SORT_MAP[sort] || SORT_MAP.created_at_desc;
    const offset = (page - 1) * limit;

    const [{ total }] = await query(`SELECT COUNT(*) AS total FROM courses c ${where}`, params);
    const rows = await query(
      `SELECT
         c.id, c.owner_id, c.title, c.description, c.created_at, c.updated_at,
         (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessons_count,
         (SELECT COUNT(*) FROM notes n JOIN lessons l ON l.id = n.lesson_id WHERE l.course_id = c.id AND n.review_status = 'approved') AS approved_notes_count
       FROM courses c
       ${where}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    return {
      data: rows.map((r) => ({
        ...r,
        id: Number(r.id),
        owner_id: Number(r.owner_id),
        lessons_count: Number(r.lessons_count),
        approved_notes_count: Number(r.approved_notes_count),
      })),
      total: Number(total),
    };
  },

  async findById(id) {
    const rows = await query(
      `SELECT
         c.id, c.owner_id, c.title, c.description, c.created_at, c.updated_at,
         (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessons_count
       FROM courses c
       WHERE c.id = ? LIMIT 1`,
      [id],
    );
    if (!rows[0]) return null;
    return {
      ...rows[0],
      id: Number(rows[0].id),
      owner_id: Number(rows[0].owner_id),
      lessons_count: Number(rows[0].lessons_count),
    };
  },

  async create(ownerId, { title, description }) {
    const res = await execute('INSERT INTO courses (owner_id, title, description) VALUES (?, ?, ?)', [
      ownerId,
      title,
      description || null,
    ]);
    return res.insertId;
  },

  async update(id, fields) {
    const sets = [];
    const params = [];
    if ('title' in fields) {
      sets.push('title = ?');
      params.push(fields.title);
    }
    if ('description' in fields) {
      sets.push('description = ?');
      params.push(fields.description || null);
    }
    params.push(id);
    await execute(`UPDATE courses SET ${sets.join(', ')} WHERE id = ?`, params);
  },

  async remove(id) {
    const res = await execute('DELETE FROM courses WHERE id = ?', [id]);
    return res.affectedRows > 0;
  },
};

import { query, execute } from '../../config/db.js';

const SORT_MAP = {
  name_asc: 't.name ASC, t.id ASC',
  name_desc: 't.name DESC, t.id DESC',
  created_at_desc: 't.created_at DESC, t.id DESC',
};

export const tagsRepository = {
  async listByOwner(ownerId, { page, limit, q, sort }) {
    const conditions = ['t.owner_id = ?'];
    const params = [ownerId];

    if (q) {
      conditions.push('t.name LIKE ?');
      params.push(`%${q}%`);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const orderBy = SORT_MAP[sort] || SORT_MAP.name_asc;
    const offset = (page - 1) * limit;

    const [{ total }] = await query(`SELECT COUNT(*) AS total FROM tags t ${where}`, params);
    const rows = await query(
      `SELECT
         t.id, t.owner_id, t.name, t.created_at, t.updated_at,
         (SELECT COUNT(*) FROM note_tags nt WHERE nt.tag_id = t.id) AS notes_count
       FROM tags t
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
        notes_count: Number(r.notes_count),
      })),
      total: Number(total),
    };
  },

  async findById(id) {
    const rows = await query('SELECT id, owner_id, name, created_at, updated_at FROM tags WHERE id = ? LIMIT 1', [id]);
    if (!rows[0]) return null;
    return { ...rows[0], id: Number(rows[0].id), owner_id: Number(rows[0].owner_id) };
  },

  async create(ownerId, name) {
    const res = await execute('INSERT INTO tags (owner_id, name) VALUES (?, ?)', [ownerId, name]);
    return res.insertId;
  },

  async update(id, name) {
    await execute('UPDATE tags SET name = ? WHERE id = ?', [name, id]);
  },

  async remove(id) {
    const res = await execute('DELETE FROM tags WHERE id = ?', [id]);
    return res.affectedRows > 0;
  },
};

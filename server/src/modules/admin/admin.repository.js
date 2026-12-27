import { query, execute } from '../../config/db.js';

const SORT_MAP = {
  created_at_desc: 'u.created_at DESC, u.id DESC',
  created_at_asc: 'u.created_at ASC, u.id ASC',
  name_asc: 'u.name ASC, u.id ASC',
  email_asc: 'u.email ASC, u.id ASC',
};

export const adminRepository = {
  async listUsers({ page, limit, q, role, status, sort }) {
    const conditions = [];
    const params = [];

    if (q) {
      conditions.push('(u.email LIKE ? OR u.name LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like);
    }
    if (role !== 'all') {
      conditions.push('u.role = ?');
      params.push(role);
    }
    if (status === 'active') {
      conditions.push('u.is_active = 1');
    } else if (status === 'locked') {
      conditions.push('u.is_active = 0');
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderBy = SORT_MAP[sort] || SORT_MAP.created_at_desc;
    const offset = (page - 1) * limit;

    const [{ total }] = await query(`SELECT COUNT(*) AS total FROM users u ${where}`, params);
    const rows = await query(
      `SELECT
         u.id, u.email, u.name, u.role, u.is_active, u.ai_daily_limit, u.created_at, u.updated_at,
         (SELECT COUNT(*) FROM courses c WHERE c.owner_id = u.id) AS courses_count,
         (SELECT COUNT(*) FROM ai_jobs j WHERE j.user_id = u.id AND j.status IN ('running', 'succeeded') AND DATE(j.created_at) = UTC_DATE()) AS ai_used_today
       FROM users u
       ${where}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    return {
      data: rows.map((r) => ({
        ...r,
        is_active: Boolean(r.is_active),
        ai_daily_limit: Number(r.ai_daily_limit),
        courses_count: Number(r.courses_count),
        ai_used_today: Number(r.ai_used_today),
      })),
      total: Number(total),
    };
  },

  async findUserById(id) {
    const rows = await query(
      'SELECT id, email, name, role, is_active, ai_daily_limit, created_at, updated_at FROM users WHERE id = ? LIMIT 1',
      [id],
    );
    if (!rows[0]) return null;
    return {
      ...rows[0],
      is_active: Boolean(rows[0].is_active),
      ai_daily_limit: Number(rows[0].ai_daily_limit),
    };
  },

  async updateUserStatus(id, isActive) {
    const res = await execute('UPDATE users SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);
    return res.affectedRows > 0;
  },

  async updateUserQuota(id, aiDailyLimit) {
    const res = await execute('UPDATE users SET ai_daily_limit = ? WHERE id = ?', [aiDailyLimit, id]);
    return res.affectedRows > 0;
  },

  async getSystemStats() {
    const [users] = await query(`
      SELECT
        COUNT(*) AS total_users,
        SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active_users,
        SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS locked_users,
        SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS admin_users
      FROM users
    `);
    const [content] = await query(`
      SELECT
        (SELECT COUNT(*) FROM courses) AS total_courses,
        (SELECT COUNT(*) FROM lessons) AS total_lessons,
        (SELECT COUNT(*) FROM notes) AS total_notes
    `);
    const [ai] = await query(`
      SELECT
        COUNT(*) AS total_jobs,
        SUM(CASE WHEN status = 'succeeded' THEN 1 ELSE 0 END) AS succeeded_jobs,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_jobs,
        SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) AS running_jobs,
        SUM(CASE WHEN DATE(created_at) = UTC_DATE() THEN 1 ELSE 0 END) AS jobs_today
      FROM ai_jobs
    `);
    return {
      users: {
        total: Number(users.total_users || 0),
        active: Number(users.active_users || 0),
        locked: Number(users.locked_users || 0),
        admins: Number(users.admin_users || 0),
      },
      content: {
        courses: Number(content.total_courses || 0),
        lessons: Number(content.total_lessons || 0),
        notes: Number(content.total_notes || 0),
      },
      ai_jobs: {
        total: Number(ai.total_jobs || 0),
        succeeded: Number(ai.succeeded_jobs || 0),
        failed: Number(ai.failed_jobs || 0),
        running: Number(ai.running_jobs || 0),
        today: Number(ai.jobs_today || 0),
      },
    };
  },
};

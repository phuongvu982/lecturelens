import { pool } from '../config/db.js';

/**
 * Thực thi một hàm bất đồng bộ trong một MySQL transaction.
 * Tự động commit nếu thành công, rollback và ném lại lỗi nếu thất bại.
 * @template T
 * @param {(conn: import('mysql2/promise').PoolConnection) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // bỏ qua lỗi rollback phụ để giữ nguyên lỗi gốc
    }
    throw err;
  } finally {
    conn.release();
  }
}

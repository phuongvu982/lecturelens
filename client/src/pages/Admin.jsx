import { useEffect, useState, useCallback } from 'react';
import { adminApi } from '../api/admin.js';
import { errorMessage } from '../api/http.js';
import { useAuth } from '../context/AuthContext.jsx';
import Pagination from '../components/Pagination.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';

export default function Admin() {
  const { user: currentAdmin } = useAuth();
  const [stats, setStats] = useState(null);
  const [usersPage, setUsersPage] = useState({ data: [], page: 1, limit: 10, total: 0 });
  const [query, setQuery] = useState({ page: 1, limit: 10, q: '', role: 'all', status: 'all', sort: 'created_at_desc' });
  const [searchInput, setSearchInput] = useState('');
  const [quotaDrafts, setQuotaDrafts] = useState({});
  const [savingQuotaId, setSavingQuotaId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [statusTarget, setStatusTarget] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, u] = await Promise.all([adminApi.stats(), adminApi.listUsers(query)]);
      setStats(s);
      setUsersPage(u);
      const qMap = {};
      for (const row of u.data || []) qMap[row.id] = row.ai_daily_limit;
      setQuotaDrafts(qMap);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveQuota = async (targetUser) => {
    const val = Number(quotaDrafts[targetUser.id]);
    if (!Number.isInteger(val) || val < 0 || val > 100) {
      setError('Hạn mức AI/ngày phải là số nguyên từ 0 đến 100');
      return;
    }
    setSavingQuotaId(targetUser.id);
    setError('');
    setSuccess('');
    try {
      await adminApi.updateUserQuota(targetUser.id, val);
      setSuccess(`Đã cập nhật hạn mức AI của ${targetUser.email} thành ${val} lượt/ngày.`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingQuotaId(null);
    }
  };

  const confirmToggleStatus = async () => {
    if (!statusTarget) return;
    setUpdatingStatus(true);
    setError('');
    setSuccess('');
    try {
      const nextActive = !statusTarget.is_active;
      await adminApi.updateUserStatus(statusTarget.id, nextActive);
      setStatusTarget(null);
      setSuccess(`${nextActive ? 'Đã mở khóa' : 'Đã khóa'} tài khoản ${statusTarget.email}.`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Quản trị hệ thống</h1>
          <p className="muted" style={{ margin: 0 }}>
            Quản lý tài khoản, hạn mức AI/ngày và thống kê tổng hợp. Admin không có quyền đọc ghi chú riêng của người học.
          </p>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {success && <div className="alert success">{success}</div>}

      {stats && (
        <div className="grid-stats">
          <div className="stat-card">
            <div className="muted small">Tổng tài khoản</div>
            <div className="stat-value">{stats.users.total}</div>
            <div className="small muted">
              Hoạt động: {stats.users.active} · Khóa: {stats.users.locked}
            </div>
          </div>
          <div className="stat-card">
            <div className="muted small">Môn học / Buổi học</div>
            <div className="stat-value">
              {stats.content.courses} / {stats.content.lessons}
            </div>
            <div className="small muted">Tổng ghi chú: {stats.content.notes}</div>
          </div>
          <div className="stat-card">
            <div className="muted small">Lượt AI hôm nay</div>
            <div className="stat-value">{stats.ai_jobs.today}</div>
            <div className="small muted">Đang chạy: {stats.ai_jobs.running}</div>
          </div>
          <div className="stat-card">
            <div className="muted small">Tổng lượt AI (OK / Lỗi)</div>
            <div className="stat-value">
              {stats.ai_jobs.succeeded} / {stats.ai_jobs.failed}
            </div>
            <div className="small muted">Tổng cộng: {stats.ai_jobs.total}</div>
          </div>
        </div>
      )}

      <div className="card">
        <h2>Quản lý người dùng & Hạn mức AI</h2>
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery((p) => ({ ...p, page: 1, q: searchInput.trim() }));
          }}
        >
          <input
            placeholder="Tìm theo email hoặc tên..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <select value={query.role} onChange={(e) => setQuery((p) => ({ ...p, page: 1, role: e.target.value }))}>
            <option value="all">Mọi vai trò</option>
            <option value="user">Học viên (user)</option>
            <option value="admin">Quản trị (admin)</option>
          </select>
          <select value={query.status} onChange={(e) => setQuery((p) => ({ ...p, page: 1, status: e.target.value }))}>
            <option value="all">Mọi trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="locked">Đang bị khóa</option>
          </select>
          <select value={query.sort} onChange={(e) => setQuery((p) => ({ ...p, page: 1, sort: e.target.value }))}>
            <option value="created_at_desc">Mới nhất</option>
            <option value="created_at_asc">Cũ nhất</option>
            <option value="name_asc">Tên A → Z</option>
            <option value="email_asc">Email A → Z</option>
          </select>
          <button type="submit" className="ghost">
            Lọc
          </button>
        </form>

        {loading ? (
          <p className="muted">Đang tải danh sách người dùng...</p>
        ) : usersPage.data.length === 0 ? (
          <div className="empty-state">Không tìm thấy tài khoản phù hợp.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Người dùng</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th>AI hôm nay / Hạn mức</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {usersPage.data.map((u) => {
                  const isSelf = Number(u.id) === Number(currentAdmin.id);
                  return (
                    <tr key={u.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{u.name}</div>
                        <div className="small muted">{u.email}</div>
                      </td>
                      <td>
                        <span className={`badge ${u.role === 'admin' ? 'badge-admin' : 'badge-neutral'}`}>{u.role}</span>
                      </td>
                      <td>
                        <span
                          className="badge"
                          style={{
                            background: u.is_active ? '#dcfce7' : '#fee2e2',
                            color: u.is_active ? '#166534' : '#991b1b',
                          }}
                        >
                          {u.is_active ? 'Hoạt động' : 'Đã khóa'}
                        </span>
                      </td>
                      <td>
                        <div className="row">
                          <span className="small muted">{u.ai_used_today} /</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            style={{ width: 72, padding: '4px 6px' }}
                            value={quotaDrafts[u.id] ?? u.ai_daily_limit}
                            onChange={(e) => setQuotaDrafts({ ...quotaDrafts, [u.id]: e.target.value })}
                          />
                          <button
                            type="button"
                            className="ghost sm"
                            disabled={savingQuotaId === u.id}
                            onClick={() => handleSaveQuota(u)}
                          >
                            {savingQuotaId === u.id ? '...' : 'Lưu'}
                          </button>
                        </div>
                      </td>
                      <td>
                        <div className="actions">
                          <button
                            type="button"
                            className={`${u.is_active ? 'danger' : 'success'} sm`}
                            disabled={isSelf}
                            title={isSelf ? 'Không thể tự khóa tài khoản của chính mình' : ''}
                            onClick={() => setStatusTarget(u)}
                          >
                            {u.is_active ? 'Khóa tài khoản' : 'Mở khóa'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={usersPage.page}
          limit={usersPage.limit}
          total={usersPage.total}
          onPageChange={(p) => setQuery((prev) => ({ ...prev, page: p }))}
        />
      </div>

      <ConfirmModal
        open={Boolean(statusTarget)}
        title={statusTarget?.is_active ? 'Xác nhận khóa tài khoản' : 'Xác nhận mở khóa tài khoản'}
        message={
          statusTarget?.is_active
            ? `Khóa tài khoản "${statusTarget?.email}" sẽ lập tức chặn mọi truy cập API của tài khoản này.`
            : `Mở khóa để tài khoản "${statusTarget?.email}" đăng nhập và sử dụng bình thường trở lại.`
        }
        confirmLabel={statusTarget?.is_active ? 'Khóa tài khoản' : 'Mở khóa'}
        danger={Boolean(statusTarget?.is_active)}
        busy={updatingStatus}
        onConfirm={confirmToggleStatus}
        onCancel={() => setStatusTarget(null)}
      />
    </>
  );
}

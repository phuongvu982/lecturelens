import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { coursesApi } from '../api/courses.js';
import { errorMessage } from '../api/http.js';
import Pagination from '../components/Pagination.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';

export default function Courses() {
  const [list, setList] = useState({ data: [], page: 1, limit: 10, total: 0 });
  const [query, setQuery] = useState({ page: 1, limit: 10, q: '', sort: 'created_at_desc' });
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form tạo/sửa môn
  const [form, setForm] = useState({ title: '', description: '' });
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Xác nhận xóa
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setList(await coursesApi.list(query));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  const onSearchSubmit = (e) => {
    e.preventDefault();
    setQuery((prev) => ({ ...prev, page: 1, q: searchInput.trim() }));
  };

  const onFormSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!form.title.trim()) {
      setError('Tên môn học không được để trống');
      return;
    }
    setSubmitting(true);
    try {
      if (editingId) {
        await coursesApi.update(editingId, { title: form.title.trim(), description: form.description.trim() });
        setSuccess('Đã cập nhật môn học');
      } else {
        await coursesApi.create({ title: form.title.trim(), description: form.description.trim() });
        setSuccess('Đã tạo môn học mới');
      }
      setForm({ title: '', description: '' });
      setEditingId(null);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (course) => {
    setEditingId(course.id);
    setForm({ title: course.title, description: course.description || '' });
    setError('');
    setSuccess('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm({ title: '', description: '' });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await coursesApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      setSuccess('Đã xóa môn học');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Môn học của tôi</h1>
          <p className="muted" style={{ margin: 0 }}>
            Tổ chức các buổi giảng video và ghi chú ôn tập theo từng môn học.
          </p>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {success && <div className="alert success">{success}</div>}

      <div className="card">
        <h2>{editingId ? 'Sửa thông tin môn học' : 'Tạo môn học mới'}</h2>
        <form onSubmit={onFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="grid-2">
            <label>
              Tên môn học *
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="VD: AI-Driven SDLC, Cơ sở dữ liệu..."
                required
                maxLength={200}
              />
            </label>
            <label>
              Mô tả ngắn
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Mục tiêu hoặc ghi chú tổng quan về môn học"
                maxLength={2000}
              />
            </label>
          </div>
          <div className="row">
            <button type="submit" disabled={submitting}>
              {submitting ? 'Đang lưu...' : editingId ? 'Lưu cập nhật' : '+ Tạo môn học'}
            </button>
            {editingId && (
              <button type="button" className="ghost" onClick={cancelEdit}>
                Hủy sửa
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <form className="toolbar" onSubmit={onSearchSubmit}>
          <input
            placeholder="Tìm theo tên hoặc mô tả môn học..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <select
            value={query.sort}
            onChange={(e) => setQuery((prev) => ({ ...prev, page: 1, sort: e.target.value }))}
          >
            <option value="created_at_desc">Mới tạo nhất</option>
            <option value="created_at_asc">Cũ nhất</option>
            <option value="title_asc">Tên A → Z</option>
            <option value="title_desc">Tên Z → A</option>
          </select>
          <button type="submit" className="ghost">
            Tìm kiếm
          </button>
        </form>

        {loading ? (
          <p className="muted">Đang tải danh sách môn học...</p>
        ) : list.data.length === 0 ? (
          <div className="empty-state">Chưa có môn học nào khớp điều kiện tìm kiếm.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tên môn học</th>
                  <th>Mô tả</th>
                  <th>Số buổi</th>
                  <th>Ghi chú duyệt</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link to={`/courses/${c.id}`} style={{ fontWeight: 600 }}>
                        {c.title}
                      </Link>
                    </td>
                    <td className="muted">{c.description || '—'}</td>
                    <td>{c.lessons_count}</td>
                    <td>{c.approved_notes_count}</td>
                    <td>
                      <div className="actions">
                        <Link to={`/courses/${c.id}`}>
                          <button type="button" className="sm">
                            Mở buổi học
                          </button>
                        </Link>
                        <button type="button" className="ghost sm" onClick={() => startEdit(c)}>
                          Sửa
                        </button>
                        <button type="button" className="danger sm" onClick={() => setDeleteTarget(c)}>
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={list.page}
          limit={list.limit}
          total={list.total}
          onPageChange={(p) => setQuery((prev) => ({ ...prev, page: p }))}
        />
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa môn học"
        message={`Bạn có chắc muốn xóa môn "${deleteTarget?.title}"? Toàn bộ buổi học, transcript và ghi chú bên trong sẽ bị xóa vĩnh viễn.`}
        confirmLabel="Xóa môn học"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

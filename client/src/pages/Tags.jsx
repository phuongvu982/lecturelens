import { useEffect, useState, useCallback } from 'react';
import { tagsApi } from '../api/tags.js';
import { errorMessage } from '../api/http.js';
import Pagination from '../components/Pagination.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';

export default function Tags() {
  const [list, setList] = useState({ data: [], page: 1, limit: 20, total: 0 });
  const [query, setQuery] = useState({ page: 1, limit: 20, q: '', sort: 'name_asc' });
  const [searchInput, setSearchInput] = useState('');
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setList(await tagsApi.list(query));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!name.trim()) {
      setError('Tên thẻ không được để trống');
      return;
    }
    setSubmitting(true);
    try {
      if (editingId) {
        await tagsApi.update(editingId, { name: name.trim() });
        setSuccess('Đã đổi tên thẻ');
      } else {
        await tagsApi.create({ name: name.trim() });
        setSuccess('Đã tạo thẻ mới');
      }
      setName('');
      setEditingId(null);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await tagsApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      setSuccess('Đã xóa thẻ');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <h1>Quản lý Thẻ (Tags)</h1>
      {error && <div className="alert error">{error}</div>}
      {success && <div className="alert success">{success}</div>}

      <div className="card">
        <h2>{editingId ? 'Đổi tên thẻ' : 'Tạo thẻ mới'}</h2>
        <form className="row" onSubmit={onSubmit}>
          <input
            style={{ flex: 1, minWidth: 200 }}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="VD: quan-trọng, thi-cuối-kỳ, sql..."
            required
            maxLength={60}
          />
          <button type="submit" disabled={submitting}>
            {submitting ? 'Đang lưu...' : editingId ? 'Lưu' : '+ Thêm thẻ'}
          </button>
          {editingId && (
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setEditingId(null);
                setName('');
              }}
            >
              Hủy
            </button>
          )}
        </form>
      </div>

      <div className="card">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery((p) => ({ ...p, page: 1, q: searchInput.trim() }));
          }}
        >
          <input
            placeholder="Tìm thẻ..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <select value={query.sort} onChange={(e) => setQuery((p) => ({ ...p, page: 1, sort: e.target.value }))}>
            <option value="name_asc">Tên A → Z</option>
            <option value="name_desc">Tên Z → A</option>
            <option value="created_at_desc">Mới tạo nhất</option>
          </select>
          <button type="submit" className="ghost">
            Lọc
          </button>
        </form>

        {loading ? (
          <p className="muted">Đang tải danh sách thẻ...</p>
        ) : list.data.length === 0 ? (
          <div className="empty-state">Chưa có thẻ nào.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tên thẻ</th>
                  <th>Số ghi chú đang gắn</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <span className="tag-chip">#{t.name}</span>
                    </td>
                    <td>{t.notes_count}</td>
                    <td>
                      <div className="actions">
                        <button
                          type="button"
                          className="ghost sm"
                          onClick={() => {
                            setEditingId(t.id);
                            setName(t.name);
                          }}
                        >
                          Sửa
                        </button>
                        <button type="button" className="danger sm" onClick={() => setDeleteTarget(t)}>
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
        title="Xác nhận xóa thẻ"
        message={`Xóa thẻ "#${deleteTarget?.name}" sẽ gỡ thẻ này khỏi các ghi chú liên quan (không xóa ghi chú).`}
        confirmLabel="Xóa thẻ"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

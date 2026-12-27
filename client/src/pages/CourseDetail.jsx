import { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { coursesApi } from '../api/courses.js';
import { lessonsApi } from '../api/lessons.js';
import { errorMessage } from '../api/http.js';
import { formatDuration } from '../constants/labels.js';
import Pagination from '../components/Pagination.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';

export default function CourseDetail() {
  const { courseId } = useParams();
  const fileInputRef = useRef(null);

  const [course, setCourse] = useState(null);
  const [list, setList] = useState({ data: [], page: 1, limit: 10, total: 0 });
  const [query, setQuery] = useState({ page: 1, limit: 10, q: '', sort: 'created_at_desc' });
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form tạo buổi học mới
  const [title, setTitle] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Sửa tiêu đề / link YouTube buổi học (không đổi transcript)
  const [editingLesson, setEditingLesson] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editYoutube, setEditYoutube] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Xóa buổi học
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [c, l] = await Promise.all([coursesApi.get(courseId), lessonsApi.listByCourse(courseId, query)]);
      setCourse(c);
      setList(l);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [courseId, query]);

  useEffect(() => {
    load();
  }, [load]);

  const onCreateLesson = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!title.trim() || !youtubeUrl.trim()) {
      setError('Vui lòng nhập tiêu đề buổi học và link YouTube');
      return;
    }
    if (!file) {
      setError('Vui lòng chọn tệp transcript (.srt hoặc .vtt)');
      return;
    }

    const fd = new FormData();
    fd.append('title', title.trim());
    fd.append('youtube_url', youtubeUrl.trim());
    fd.append('transcript', file);

    setSubmitting(true);
    try {
      await lessonsApi.create(courseId, fd);
      setTitle('');
      setYoutubeUrl('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setSuccess('Đã nạp buổi học và tách đoạn transcript thành công');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (lesson) => {
    setEditingLesson(lesson);
    setEditTitle(lesson.title);
    setEditYoutube(lesson.youtube_url);
    setError('');
    setSuccess('');
  };

  const onSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingLesson) return;
    setSavingEdit(true);
    setError('');
    try {
      await lessonsApi.update(editingLesson.id, {
        title: editTitle.trim(),
        youtube_url: editYoutube.trim(),
      });
      setEditingLesson(null);
      setSuccess('Đã cập nhật thông tin buổi học');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await lessonsApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      setSuccess('Đã xóa buổi học');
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
          <div className="small muted">
            <Link to="/courses">← Quay lại danh sách môn học</Link>
          </div>
          <h1>{course?.title || 'Chi tiết môn học'}</h1>
          {course?.description && (
            <p className="muted" style={{ margin: 0 }}>
              {course.description}
            </p>
          )}
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {success && <div className="alert success">{success}</div>}

      <div className="card">
        <h2>Thêm buổi học mới (Link YouTube + tệp .srt / .vtt)</h2>
        <p className="muted small" style={{ marginTop: 0 }}>
          Transcript được tách đoạn và lưu cố định một lần. Nếu muốn đổi transcript khác, hãy tạo buổi học mới để không
          lệch mốc thời gian.
        </p>
        <form onSubmit={onCreateLesson} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="grid-2">
            <label>
              Tiêu đề buổi học *
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Buổi 2 – Express Middleware & Transaction"
                required
                maxLength={200}
              />
            </label>
            <label>
              Link YouTube *
              <input
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                required
              />
            </label>
          </div>
          <label>
            Tệp transcript (.srt hoặc .vtt, tối đa 5MB) *
            <input
              ref={fileInputRef}
              type="file"
              accept=".srt,.vtt,text/plain"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              required
            />
          </label>
          <div>
            <button type="submit" disabled={submitting}>
              {submitting ? 'Đang kiểm tra & nạp transcript...' : '+ Tạo buổi học'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery((prev) => ({ ...prev, page: 1, q: searchInput.trim() }));
          }}
        >
          <input
            placeholder="Tìm buổi học theo tiêu đề hoặc tên tệp..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <select
            value={query.sort}
            onChange={(e) => setQuery((prev) => ({ ...prev, page: 1, sort: e.target.value }))}
          >
            <option value="created_at_desc">Mới nhất</option>
            <option value="created_at_asc">Cũ nhất</option>
            <option value="title_asc">Tiêu đề A → Z</option>
            <option value="title_desc">Tiêu đề Z → A</option>
          </select>
          <button type="submit" className="ghost">
            Lọc
          </button>
        </form>

        {loading ? (
          <p className="muted">Đang tải danh sách buổi học...</p>
        ) : list.data.length === 0 ? (
          <div className="empty-state">Môn học chưa có buổi học nào. Hãy tải tệp .srt/.vtt ở form phía trên.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Buổi học</th>
                  <th>Thời lượng / Đoạn</th>
                  <th>Ghi chú</th>
                  <th>Độ phủ</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <Link to={`/lessons/${l.id}`} style={{ fontWeight: 600 }}>
                        {l.title}
                      </Link>
                      <div className="small muted">{l.transcript_filename}</div>
                    </td>
                    <td className="small">
                      {formatDuration(l.total_duration_sec)} · {l.segments_count} đoạn
                    </td>
                    <td className="small">
                      {l.approved_notes_count} duyệt
                      {l.draft_notes_count > 0 && (
                        <span className="badge" style={{ marginLeft: 6, background: '#fef3c7', color: '#92400e' }}>
                          {l.draft_notes_count} nháp
                        </span>
                      )}
                    </td>
                    <td style={{ minWidth: 140 }}>
                      <div className="small" style={{ fontWeight: 600, marginBottom: 4 }}>
                        {l.coverage_percent}%
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${Math.min(100, l.coverage_percent)}%` }} />
                      </div>
                    </td>
                    <td>
                      <div className="actions">
                        <Link to={`/lessons/${l.id}`}>
                          <button type="button" className="sm">
                            Học & Ghi chú
                          </button>
                        </Link>
                        <button type="button" className="ghost sm" onClick={() => openEdit(l)}>
                          Sửa
                        </button>
                        <button type="button" className="danger sm" onClick={() => setDeleteTarget(l)}>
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

      {editingLesson && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-box" style={{ maxWidth: 480 }}>
            <h2>Sửa thông tin buổi học</h2>
            <p className="muted small">Chỉ sửa tiêu đề hoặc link YouTube; transcript giữ nguyên để bảo toàn timestamp.</p>
            <form onSubmit={onSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label>
                Tiêu đề *
                <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required maxLength={200} />
              </label>
              <label>
                Link YouTube *
                <input type="url" value={editYoutube} onChange={(e) => setEditYoutube(e.target.value)} required />
              </label>
              <div className="actions">
                <button type="button" className="ghost" disabled={savingEdit} onClick={() => setEditingLesson(null)}>
                  Hủy
                </button>
                <button type="submit" disabled={savingEdit}>
                  {savingEdit ? 'Đang lưu...' : 'Lưu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa buổi học"
        message={`Xóa buổi "${deleteTarget?.title}" sẽ xóa toàn bộ đoạn transcript, ghi chú và lịch sử ôn tập của buổi này.`}
        confirmLabel="Xóa buổi học"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

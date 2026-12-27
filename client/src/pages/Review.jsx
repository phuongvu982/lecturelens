import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { notesApi } from '../api/notes.js';
import { coursesApi } from '../api/courses.js';
import { tagsApi } from '../api/tags.js';
import { errorMessage } from '../api/http.js';
import { NOTE_CATEGORIES } from '../constants/labels.js';
import NoteCard from '../components/NoteCard.jsx';
import Pagination from '../components/Pagination.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';

export default function Review() {
  const [searchParams] = useSearchParams();
  const initialMastery = searchParams.get('mastery') || 'all';
  const initialCategory = searchParams.get('category') || 'all';

  const [list, setList] = useState({ data: [], page: 1, limit: 10, total: 0 });
  const [courses, setCourses] = useState([]);
  const [tags, setTags] = useState([]);
  const [filters, setFilters] = useState({
    page: 1,
    limit: 10,
    q: '',
    course_id: '',
    category: initialCategory,
    review_status: 'approved',
    mastery_status: initialMastery,
    tag_id: '',
    is_done: 'all',
    sort: 'updated_at_desc',
  });
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadMeta = useCallback(async () => {
    try {
      const [cRes, tRes] = await Promise.all([coursesApi.list({ limit: 100 }), tagsApi.list({ limit: 100 })]);
      setCourses(cRes.data || []);
      setTags(tRes.data || []);
    } catch {
      // ignore meta fail; main load reports error
    }
  }, []);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { ...filters };
      if (!params.course_id) delete params.course_id;
      if (!params.tag_id) delete params.tag_id;
      setList(await notesApi.list(params));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handleMastery = async (noteId, mastery) => {
    setError('');
    try {
      await notesApi.updateMastery(noteId, mastery);
      await loadNotes();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const handleToggleDone = async (note, isDone) => {
    setError('');
    try {
      await notesApi.update(note.id, { is_done: isDone });
      await loadNotes();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await notesApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      await loadNotes();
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
          <h1>Ôn tập xuyên buổi & Môn học</h1>
          <p className="muted" style={{ margin: 0 }}>
            Lọc nhanh các ý còn Mơ hồ, lời dặn chưa hoàn thành hoặc tìm kiếm ghi chú theo thẻ xuyên suốt toàn bộ môn học.
          </p>
        </div>
        <div className="row">
          <button
            type="button"
            className={filters.mastery_status === 'fuzzy' ? '' : 'ghost'}
            onClick={() =>
              setFilters((p) => ({
                ...p,
                page: 1,
                review_status: 'approved',
                mastery_status: 'fuzzy',
                category: 'all',
                is_done: 'all',
              }))
            }
          >
            Chỉ xem Mơ hồ
          </button>
          <button
            type="button"
            className={filters.category === 'reminder_deadline' && filters.is_done === 'false' ? '' : 'ghost'}
            onClick={() =>
              setFilters((p) => ({
                ...p,
                page: 1,
                review_status: 'approved',
                mastery_status: 'all',
                category: 'reminder_deadline',
                is_done: 'false',
              }))
            }
          >
            Deadline chưa xong
          </button>
          <button
            type="button"
            className={filters.mastery_status === 'all' && filters.category === 'all' ? '' : 'ghost'}
            onClick={() =>
              setFilters((p) => ({
                ...p,
                page: 1,
                review_status: 'approved',
                mastery_status: 'all',
                category: 'all',
                is_done: 'all',
                course_id: '',
                tag_id: '',
              }))
            }
          >
            Tất cả đã duyệt
          </button>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setFilters((p) => ({ ...p, page: 1, q: searchInput.trim() }));
          }}
        >
          <input
            placeholder="Tìm từ khóa trong ghi chú..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <select
            value={filters.course_id}
            onChange={(e) => setFilters((p) => ({ ...p, page: 1, course_id: e.target.value }))}
          >
            <option value="">Tất cả môn học</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <select
            value={filters.category}
            onChange={(e) => setFilters((p) => ({ ...p, page: 1, category: e.target.value }))}
          >
            <option value="all">Tất cả 4 nhóm</option>
            {NOTE_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            value={filters.mastery_status}
            onChange={(e) => setFilters((p) => ({ ...p, page: 1, mastery_status: e.target.value }))}
          >
            <option value="all">Mọi mức hiểu</option>
            <option value="new">Mới lưu</option>
            <option value="fuzzy">Mơ hồ</option>
            <option value="mastered">Đã hiểu</option>
          </select>
          <select
            value={filters.tag_id}
            onChange={(e) => setFilters((p) => ({ ...p, page: 1, tag_id: e.target.value }))}
          >
            <option value="">Mọi thẻ</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>
                #{t.name}
              </option>
            ))}
          </select>
          <select
            value={filters.sort}
            onChange={(e) => setFilters((p) => ({ ...p, page: 1, sort: e.target.value }))}
          >
            <option value="updated_at_desc">Cập nhật gần nhất</option>
            <option value="due_date_asc">Hạn gần nhất</option>
            <option value="created_at_desc">Mới tạo nhất</option>
            <option value="start_sec_asc">Thứ tự timestamp</option>
          </select>
          <button type="submit" className="ghost">
            Lọc
          </button>
        </form>

        {loading ? (
          <p className="muted">Đang tải danh sách ghi chú ôn tập...</p>
        ) : list.data.length === 0 ? (
          <div className="empty-state">Không có ghi chú nào khớp bộ lọc hiện tại.</div>
        ) : (
          list.data.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              showLessonLink
              onDelete={setDeleteTarget}
              onMastery={handleMastery}
              onToggleDone={handleToggleDone}
            />
          ))
        )}

        <Pagination
          page={list.page}
          limit={list.limit}
          total={list.total}
          onPageChange={(p) => setFilters((prev) => ({ ...prev, page: p }))}
        />
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa ghi chú"
        message="Bạn có chắc muốn xóa ghi chú này?"
        confirmLabel="Xóa"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

import { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { lessonsApi } from '../api/lessons.js';
import { notesApi } from '../api/notes.js';
import { tagsApi } from '../api/tags.js';
import { errorMessage } from '../api/http.js';
import { NOTE_CATEGORIES, formatDuration } from '../constants/labels.js';
import CoverageMap from '../components/CoverageMap.jsx';
import NoteCard from '../components/NoteCard.jsx';
import NoteFormModal from '../components/NoteFormModal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import Pagination from '../components/Pagination.jsx';

export default function LessonDetail() {
  const { lessonId } = useParams();
  const pollTimerRef = useRef(null);

  const [lesson, setLesson] = useState(null);
  const [notesPage, setNotesPage] = useState({ data: [], page: 1, limit: 20, total: 0 });
  const [tags, setTags] = useState([]);
  const [filters, setFilters] = useState({
    page: 1,
    limit: 20,
    q: '',
    category: 'all',
    review_status: 'all',
    mastery_status: 'all',
    sort: 'start_sec_asc',
  });
  const [searchInput, setSearchInput] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // AI Draft state
  const [aiStarting, setAiStarting] = useState(false);
  const [aiJob, setAiJob] = useState(null);
  const [approvingAll, setApprovingAll] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Modal ghi chú
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [editingNote, setEditingNote] = useState(null);
  const [defaultSegIds, setDefaultSegIds] = useState([]);
  const [savingNote, setSavingNote] = useState(false);
  const [modalError, setModalError] = useState('');

  // Xóa ghi chú
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadLessonAndTags = useCallback(async () => {
    const [detail, tagsRes] = await Promise.all([lessonsApi.getDetail(lessonId), tagsApi.list({ limit: 100 })]);
    setLesson(detail);
    setAiJob(detail.latest_ai_job || null);
    setTags(tagsRes.data || []);
  }, [lessonId]);

  const loadNotes = useCallback(async () => {
    const res = await notesApi.list({ ...filters, lesson_id: Number(lessonId) });
    setNotesPage(res);
  }, [lessonId, filters]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      await Promise.all([loadLessonAndTags(), loadNotes()]);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [loadLessonAndTags, loadNotes]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Poll tiến độ AI job khi đang running
  useEffect(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (aiJob?.status !== 'running') return;

    pollTimerRef.current = setInterval(async () => {
      try {
        const { job } = await lessonsApi.getLatestAiJob(lessonId);
        setAiJob(job);
        if (job && job.status !== 'running') {
          clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
          if (job.status === 'succeeded') {
            setNotice(
              `AI đã tạo ${job.generated_count} ghi chú nháp có nguồn${
                job.discarded_count > 0 ? ` (tự loại ${job.discarded_count} ý không trỏ được nguồn thật)` : ''
              }.`,
            );
          } else if (job.status === 'failed') {
            setNotice('');
          }
          await Promise.all([loadLessonAndTags(), loadNotes()]);
        }
      } catch {
        // giữ nguyên timer cho lần thử kế tiếp
      }
    }, 2000);

    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [aiJob?.status, lessonId, loadLessonAndTags, loadNotes]);

  const handleStartAiDraft = async () => {
    setError('');
    setNotice('');
    setAiStarting(true);
    try {
      const { job } = await lessonsApi.startAiDraft(lessonId);
      setAiJob(job);
      setNotice('Đang chạy tạo bản nháp bằng AI nền... Bạn vẫn có thể xem transcript trong lúc chờ.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setAiStarting(false);
    }
  };

  const handleApproveAll = async () => {
    setError('');
    setNotice('');
    setApprovingAll(true);
    try {
      const res = await lessonsApi.approveAllDrafts(lessonId);
      setNotice(
        res.approved_count > 0
          ? `Đã duyệt nhanh ${res.approved_count} ghi chú nháp.`
          : 'Hiện không còn ghi chú nháp nào cần duyệt.',
      );
      await Promise.all([loadLessonAndTags(), loadNotes()]);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setApprovingAll(false);
    }
  };

  const handleExportMarkdown = async () => {
    setError('');
    setNotice('');
    setExporting(true);
    try {
      const { blob, filename } = await lessonsApi.exportMarkdown(lessonId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice(`Đã tải tệp Markdown (${filename}).`);
    } catch (err) {
      // Khi responseType='blob' trả lỗi JSON (400 NO_APPROVED_NOTES), đọc text JSON để hiển thị đúng message server
      if (err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const parsed = JSON.parse(text);
          setError(parsed?.error?.message || 'Không thể xuất Markdown');
          return;
        } catch {
          // fallback
        }
      }
      setError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const openCreateModal = (segId = null) => {
    setModalMode('create');
    setEditingNote(null);
    setDefaultSegIds(segId ? [segId] : []);
    setModalError('');
    setModalOpen(true);
  };

  const openEditModal = (note) => {
    setModalMode('edit');
    setEditingNote(note);
    setDefaultSegIds([]);
    setModalError('');
    setModalOpen(true);
  };

  const handleSaveNote = async (payload) => {
    setSavingNote(true);
    setModalError('');
    try {
      if (modalMode === 'edit' && editingNote) {
        await notesApi.update(editingNote.id, payload);
        setNotice('Đã cập nhật ghi chú.');
      } else {
        await notesApi.createForLesson(lessonId, payload);
        setNotice('Đã thêm ghi chú thủ công (mặc định Đã duyệt).');
      }
      setModalOpen(false);
      await Promise.all([loadLessonAndTags(), loadNotes()]);
    } catch (err) {
      setModalError(errorMessage(err));
    } finally {
      setSavingNote(false);
    }
  };

  const handleReviewStatus = async (noteId, status) => {
    setError('');
    try {
      await notesApi.updateReviewStatus(noteId, status);
      await Promise.all([loadLessonAndTags(), loadNotes()]);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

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

  const confirmDeleteNote = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await notesApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      setNotice('Đã xóa ghi chú.');
      await Promise.all([loadLessonAndTags(), loadNotes()]);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const isAiRunning = aiStarting || aiJob?.status === 'running';

  return (
    <>
      {lesson && (
        <div className="page-header">
          <div>
            <div className="small muted">
              <Link to={`/courses/${lesson.course_id}`}>← {lesson.course_title}</Link>
            </div>
            <h1>{lesson.title}</h1>
            <div className="row small muted">
              <a href={lesson.youtube_url} target="_blank" rel="noreferrer">
                ▶ Mở video YouTube gốc
              </a>
              <span>·</span>
              <span>
                {lesson.transcript_filename} ({formatDuration(lesson.total_duration_sec)})
              </span>
            </div>
          </div>

          <div className="row">
            <button type="button" onClick={handleStartAiDraft} disabled={isAiRunning}>
              {isAiRunning ? '⏳ AI đang tạo nháp...' : '✨ Tạo bản nháp bằng AI'}
            </button>
            <button type="button" className="success" onClick={handleApproveAll} disabled={approvingAll}>
              {approvingAll ? 'Đang duyệt...' : '✓ Duyệt nhanh tất cả'}
            </button>
            <button type="button" className="ghost" onClick={() => openCreateModal(null)}>
              + Thêm ghi chú tay
            </button>
            <button type="button" className="ghost" onClick={handleExportMarkdown} disabled={exporting}>
              {exporting ? 'Đang xuất...' : '⬇ Xuất Markdown'}
            </button>
          </div>
        </div>
      )}

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      {aiJob?.status === 'running' && (
        <div className="alert info">
          Đang xử lý bản nháp AI nền cho buổi học này (Job #{aiJob.id}). Transcript được gửi tới dịch vụ AI đã cấu hình
          để trích xuất 4 nhóm ghi chú gắn nguồn.
        </div>
      )}
      {aiJob?.status === 'failed' && (
        <div className="alert warning">
          <strong>Lượt tạo AI gần nhất thất bại:</strong> {aiJob.error_message || 'Không rõ nguyên nhân'}. Toàn bộ ghi
          chú hiện có được giữ nguyên vẹn — bạn có thể thử lại hoặc bấm <strong>"+ Thêm ghi chú tay"</strong>.
        </div>
      )}

      {loading && <div className="card muted">Đang tải buổi học, transcript và ghi chú...</div>}

      {!loading && lesson && (
        <>
          <CoverageMap
            coverage={lesson.coverage}
            segments={lesson.segments}
            onSelectUncovered={(segId) => openCreateModal(segId)}
          />

          <div className="lesson-grid">
            {/* Cột trái: Transcript gốc có timestamp */}
            <div className="card">
              <div className="row-between" style={{ marginBottom: 10 }}>
                <h2>Transcript gốc ({lesson.segments.length} đoạn)</h2>
                <span className="small muted">Bấm timestamp để mở YouTube</span>
              </div>
              <div className="transcript-panel">
                {lesson.segments.map((seg) => (
                  <div key={seg.id} className={`segment-item ${seg.is_covered ? 'covered' : 'uncovered'}`}>
                    <div className="row-between" style={{ marginBottom: 4 }}>
                      <a href={seg.youtube_timestamp_url} target="_blank" rel="noreferrer" className="ts-chip">
                        ▶ #{seg.seq_index} · {seg.timestamp_label}
                      </a>
                      <button
                        type="button"
                        className="ghost sm"
                        onClick={() => openCreateModal(seg.id)}
                        title="Tạo ghi chú thủ công gắn đoạn này"
                      >
                        + Ghi chú
                      </button>
                    </div>
                    <div>{seg.text}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Cột phải: Ghi chú 4 nhóm & bộ lọc */}
            <div className="card">
              <h2>Ghi chú buổi học ({notesPage.total})</h2>
              <form
                className="toolbar"
                onSubmit={(e) => {
                  e.preventDefault();
                  setFilters((prev) => ({ ...prev, page: 1, q: searchInput.trim() }));
                }}
              >
                <input
                  placeholder="Tìm nội dung ghi chú..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
                <select
                  value={filters.category}
                  onChange={(e) => setFilters((prev) => ({ ...prev, page: 1, category: e.target.value }))}
                >
                  <option value="all">Tất cả 4 nhóm</option>
                  {NOTE_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  value={filters.review_status}
                  onChange={(e) => setFilters((prev) => ({ ...prev, page: 1, review_status: e.target.value }))}
                >
                  <option value="all">Mọi trạng thái duyệt</option>
                  <option value="draft">Nháp</option>
                  <option value="approved">Đã duyệt</option>
                  <option value="rejected">Đã loại</option>
                </select>
                <select
                  value={filters.mastery_status}
                  onChange={(e) => setFilters((prev) => ({ ...prev, page: 1, mastery_status: e.target.value }))}
                >
                  <option value="all">Mọi mức hiểu</option>
                  <option value="new">Mới lưu</option>
                  <option value="fuzzy">Mơ hồ</option>
                  <option value="mastered">Đã hiểu</option>
                </select>
                <select
                  value={filters.sort}
                  onChange={(e) => setFilters((prev) => ({ ...prev, page: 1, sort: e.target.value }))}
                >
                  <option value="start_sec_asc">Theo thứ tự video</option>
                  <option value="created_at_desc">Mới tạo nhất</option>
                  <option value="due_date_asc">Hạn gần nhất</option>
                </select>
                <button type="submit" className="ghost">
                  Lọc
                </button>
              </form>

              {notesPage.data.length === 0 ? (
                <div className="empty-state">
                  Chưa có ghi chú nào khớp bộ lọc. Hãy bấm <strong>"Tạo bản nháp bằng AI"</strong> hoặc{' '}
                  <strong>"+ Thêm ghi chú tay"</strong>.
                </div>
              ) : (
                notesPage.data.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    onEdit={openEditModal}
                    onDelete={setDeleteTarget}
                    onReviewStatus={handleReviewStatus}
                    onMastery={handleMastery}
                    onToggleDone={handleToggleDone}
                  />
                ))
              )}

              <Pagination
                page={notesPage.page}
                limit={notesPage.limit}
                total={notesPage.total}
                onPageChange={(p) => setFilters((prev) => ({ ...prev, page: p }))}
              />
            </div>
          </div>
        </>
      )}

      <NoteFormModal
        open={modalOpen}
        mode={modalMode}
        initialNote={editingNote}
        defaultSegmentIds={defaultSegIds}
        segments={lesson?.segments || []}
        tags={tags}
        busy={savingNote}
        error={modalError}
        onSubmit={handleSaveNote}
        onClose={() => setModalOpen(false)}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa ghi chú"
        message="Bạn có chắc muốn xóa ghi chú này cùng lịch sử ôn tập đi kèm?"
        confirmLabel="Xóa ghi chú"
        busy={deleting}
        onConfirm={confirmDeleteNote}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

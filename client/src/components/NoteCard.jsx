import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORY_MAP, MASTERY_MAP, MASTERY_OPTIONS, REVIEW_STATUS_MAP } from '../constants/labels.js';
import { notesApi } from '../api/notes.js';
import { errorMessage } from '../api/http.js';

export default function NoteCard({
  note,
  showLessonLink = false,
  onEdit,
  onDelete,
  onReviewStatus,
  onMastery,
  onToggleDone,
}) {
  const [busyAction, setBusyAction] = useState(false);
  const [logsOpen, setLogsOpen] = useState(false);
  const [logs, setLogs] = useState(null);
  const [logsError, setLogsError] = useState('');

  const cat = CATEGORY_MAP[note.category] || { label: note.category, color: '#334155', bg: '#e2e8f0' };
  const rev = REVIEW_STATUS_MAP[note.review_status] || { label: note.review_status, color: '#334155', bg: '#e2e8f0' };

  const runAction = async (fn) => {
    setBusyAction(true);
    try {
      await fn();
    } finally {
      setBusyAction(false);
    }
  };

  const toggleLogs = async () => {
    if (logsOpen) {
      setLogsOpen(false);
      return;
    }
    setLogsOpen(true);
    setLogsError('');
    try {
      const data = await notesApi.listReviewLogs(note.id);
      setLogs(data);
    } catch (err) {
      setLogsError(errorMessage(err));
    }
  };

  return (
    <div className={`note-card ${note.review_status === 'draft' ? 'is-draft' : ''} ${note.review_status === 'rejected' ? 'is-rejected' : ''}`}>
      <div className="row-between">
        <div className="row">
          <span className="badge" style={{ background: cat.bg, color: cat.color }}>
            {cat.label}
          </span>
          <span className="badge" style={{ background: rev.bg, color: rev.color }}>
            {rev.label}
          </span>
          <span className={`badge ${note.origin === 'ai' ? 'badge-ai' : 'badge-manual'}`}>
            {note.origin === 'ai' ? (note.is_edited ? 'AI (đã sửa)' : 'AI nháp') : 'Thủ công'}
          </span>
          {note.category === 'reminder_deadline' && note.due_date && (
            <span className="badge" style={{ background: '#fef2f2', color: '#b91c1c' }}>
              Hạn: {note.due_date}
            </span>
          )}
        </div>
        <div className="actions">
          {onEdit && (
            <button type="button" className="ghost sm" disabled={busyAction} onClick={() => onEdit(note)}>
              Sửa
            </button>
          )}
          {onDelete && (
            <button type="button" className="danger sm" disabled={busyAction} onClick={() => onDelete(note)}>
              Xóa
            </button>
          )}
        </div>
      </div>

      {showLessonLink && (
        <div className="small muted" style={{ marginTop: 6 }}>
          {note.course_title} / <Link to={`/lessons/${note.lesson_id}`}>{note.lesson_title}</Link>
        </div>
      )}

      <div className="note-content">
        {note.category === 'reminder_deadline' && onToggleDone ? (
          <label style={{ flexDirection: 'row', alignItems: 'center', gap: 8, fontWeight: 600, color: '#0f172a' }}>
            <input
              type="checkbox"
              checked={Boolean(note.is_done)}
              disabled={busyAction}
              onChange={(e) => runAction(() => onToggleDone(note, e.target.checked))}
            />
            <span style={{ textDecoration: note.is_done ? 'line-through' : 'none' }}>{note.content}</span>
          </label>
        ) : (
          note.content
        )}
      </div>

      {note.explanation && <p className="note-explanation">{note.explanation}</p>}

      {/* Nguồn transcript + YouTube timestamp */}
      <div className="row" style={{ marginBottom: 8 }}>
        {note.sources?.map((s) => (
          <a
            key={s.segment_id}
            href={s.youtube_timestamp_url}
            target="_blank"
            rel="noreferrer"
            className="ts-chip"
            title={`Mở YouTube tại ${s.timestamp_label}: ${s.text}`}
          >
            ▶ {s.timestamp_label}
          </a>
        ))}
        {note.tags?.map((t) => (
          <span key={t.id} className="tag-chip">
            #{t.name}
          </span>
        ))}
      </div>

      {/* Thanh hành động duyệt hoặc ôn tập */}
      <div className="row-between" style={{ borderTop: '1px solid #f1f5f9', paddingTop: 8 }}>
        {note.review_status !== 'approved' ? (
          <div className="row">
            {onReviewStatus && (
              <button
                type="button"
                className="success sm"
                disabled={busyAction}
                onClick={() => runAction(() => onReviewStatus(note.id, 'approved'))}
              >
                ✓ Duyệt
              </button>
            )}
            {note.review_status !== 'rejected' && onReviewStatus && (
              <button
                type="button"
                className="ghost sm"
                disabled={busyAction}
                onClick={() => runAction(() => onReviewStatus(note.id, 'rejected'))}
              >
                ✕ Loại
              </button>
            )}
          </div>
        ) : (
          <div className="row">
            <span className="small muted">Mức hiểu:</span>
            <div className="mastery-group">
              {MASTERY_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  disabled={busyAction}
                  className={`mastery-btn ${note.mastery_status === opt.key ? 'active' : ''}`}
                  onClick={() =>
                    runAction(async () => {
                      await onMastery?.(note.id, opt.key);
                      if (logsOpen) {
                        const updated = await notesApi.listReviewLogs(note.id);
                        setLogs(updated);
                      }
                    })
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button type="button" className="ghost sm" onClick={toggleLogs}>
              {logsOpen ? 'Ẩn lịch sử' : 'Lịch sử ôn'}
            </button>
          </div>
        )}

        {note.review_status === 'approved' && onReviewStatus && (
          <button
            type="button"
            className="ghost sm"
            disabled={busyAction}
            onClick={() => runAction(() => onReviewStatus(note.id, 'rejected'))}
          >
            Loại bỏ
          </button>
        )}
      </div>

      {logsOpen && (
        <div className="log-list">
          {logsError && <div className="error">{logsError}</div>}
          {!logsError && logs === null && <span className="muted">Đang tải lịch sử...</span>}
          {!logsError && logs?.length === 0 && <span className="muted">Chưa có lịch sử thay đổi mức hiểu.</span>}
          {!logsError && logs?.length > 0 && (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {logs.map((l) => (
                <li key={l.id}>
                  <strong>{MASTERY_MAP[l.from_status]?.label || l.from_status}</strong> →{' '}
                  <strong>{MASTERY_MAP[l.to_status]?.label || l.to_status}</strong>{' '}
                  <span className="muted">({new Date(l.created_at).toLocaleString('vi-VN')})</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { NOTE_CATEGORIES } from '../constants/labels.js';

export default function NoteFormModal({
  open,
  mode = 'create',
  initialNote = null,
  defaultSegmentIds = [],
  segments = [],
  tags = [],
  busy = false,
  error = '',
  onSubmit,
  onClose,
}) {
  const [category, setCategory] = useState('key_point');
  const [content, setContent] = useState('');
  const [explanation, setExplanation] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [isDone, setIsDone] = useState(false);
  const [selectedSegIds, setSelectedSegIds] = useState([]);
  const [selectedTagIds, setSelectedTagIds] = useState([]);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!open) return;
    setLocalError('');
    if (mode === 'edit' && initialNote) {
      setCategory(initialNote.category);
      setContent(initialNote.content || '');
      setExplanation(initialNote.explanation || '');
      setDueDate(initialNote.due_date || '');
      setIsDone(Boolean(initialNote.is_done));
      setSelectedSegIds(initialNote.sources?.map((s) => s.segment_id) || []);
      setSelectedTagIds(initialNote.tags?.map((t) => t.id) || []);
    } else {
      setCategory('key_point');
      setContent('');
      setExplanation('');
      setDueDate('');
      setIsDone(false);
      setSelectedSegIds(defaultSegmentIds.length > 0 ? defaultSegmentIds : segments[0] ? [segments[0].id] : []);
      setSelectedTagIds([]);
    }
  }, [open, mode, initialNote, defaultSegmentIds, segments]);

  if (!open) return null;

  const toggleId = (list, setList, id) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setLocalError('');
    if (!content.trim()) {
      setLocalError('Vui lòng nhập nội dung ghi chú');
      return;
    }
    if (selectedSegIds.length === 0) {
      setLocalError('Mỗi ghi chú bắt buộc phải gắn ít nhất 1 đoạn transcript nguồn');
      return;
    }
    onSubmit({
      category,
      content: content.trim(),
      explanation: explanation.trim(),
      due_date: category === 'reminder_deadline' && dueDate ? dueDate : null,
      is_done: category === 'reminder_deadline' ? isDone : false,
      segment_ids: selectedSegIds,
      tag_ids: selectedTagIds,
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-box">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h2>{mode === 'edit' ? 'Chỉnh sửa ghi chú' : 'Thêm ghi chú thủ công'}</h2>
          <button type="button" className="ghost sm" disabled={busy} onClick={onClose}>
            Đóng
          </button>
        </div>

        {(localError || error) && <div className="alert error">{localError || error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label>
            Nhóm ghi chú (4 nhóm cố định)
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {NOTE_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            Nội dung ngắn gọn *
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Ý chính / thao tác / lời dặn / thuật ngữ..."
              required
              maxLength={2000}
            />
          </label>

          <label>
            Giải thích dễ hiểu
            <textarea
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Giải thích thêm bằng ngôn ngữ của bạn..."
              maxLength={3000}
            />
          </label>

          {category === 'reminder_deadline' && (
            <div className="row" style={{ gap: 16 }}>
              <label style={{ flex: 1 }}>
                Ngày hạn nộp (tuỳ chọn)
                <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </label>
              <label style={{ flexDirection: 'row', alignItems: 'center', marginTop: 20 }}>
                <input type="checkbox" checked={isDone} onChange={(e) => setIsDone(e.target.checked)} />
                Đã hoàn thành
              </label>
            </div>
          )}

          <div>
            <div style={{ fontWeight: 500, fontSize: '0.9rem', marginBottom: 4 }}>
              Đoạn transcript nguồn (bắt buộc ≥ 1 đoạn) *
            </div>
            <div className="segment-picker">
              {segments.map((seg) => (
                <label key={seg.id}>
                  <input
                    type="checkbox"
                    checked={selectedSegIds.includes(seg.id)}
                    onChange={() => toggleId(selectedSegIds, setSelectedSegIds, seg.id)}
                  />
                  <span>
                    <strong>
                      #{seg.seq_index} [{seg.timestamp_label}]
                    </strong>{' '}
                    {seg.text}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {tags.length > 0 && (
            <div>
              <div style={{ fontWeight: 500, fontSize: '0.9rem', marginBottom: 4 }}>Thẻ gắn kèm</div>
              <div className="row">
                {tags.map((tag) => {
                  const active = selectedTagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      className={`sm ${active ? '' : 'ghost'}`}
                      onClick={() => toggleId(selectedTagIds, setSelectedTagIds, tag.id)}
                    >
                      #{tag.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="actions" style={{ marginTop: 6 }}>
            <button type="button" className="ghost" disabled={busy} onClick={onClose}>
              Hủy
            </button>
            <button type="submit" disabled={busy}>
              {busy ? 'Đang lưu...' : mode === 'edit' ? 'Lưu thay đổi' : 'Tạo ghi chú'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

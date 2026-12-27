export const NOTE_CATEGORIES = [
  { key: 'key_point', label: 'Ý chính', short: 'Ý chính', color: '#2563eb', bg: '#dbeafe' },
  { key: 'demo_step', label: 'Thao tác / Demo', short: 'Demo', color: '#7c3aed', bg: '#ede9fe' },
  { key: 'reminder_deadline', label: 'Lời dặn & Deadline', short: 'Deadline', color: '#b45309', bg: '#fef3c7' },
  { key: 'terminology', label: 'Thuật ngữ mới', short: 'Thuật ngữ', color: '#0f766e', bg: '#ccfbf1' },
];

export const CATEGORY_MAP = Object.fromEntries(NOTE_CATEGORIES.map((c) => [c.key, c]));

export const REVIEW_STATUS_MAP = {
  draft: { label: 'Nháp', color: '#92400e', bg: '#fef3c7' },
  approved: { label: 'Đã duyệt', color: '#065f46', bg: '#d1fae5' },
  rejected: { label: 'Đã loại', color: '#991b1b', bg: '#fee2e2' },
};

export const MASTERY_OPTIONS = [
  { key: 'new', label: 'Mới lưu', color: '#374151', bg: '#f3f4f6' },
  { key: 'fuzzy', label: 'Mơ hồ', color: '#9a3412', bg: '#ffedd5' },
  { key: 'mastered', label: 'Đã hiểu', color: '#166534', bg: '#dcfce7' },
];

export const MASTERY_MAP = Object.fromEntries(MASTERY_OPTIONS.map((m) => [m.key, m]));

export function formatDuration(totalSec) {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

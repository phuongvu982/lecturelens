export default function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Xác nhận',
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-box" style={{ maxWidth: 440 }}>
        <h2>{title}</h2>
        <p className="muted" style={{ marginBottom: 18 }}>
          {message}
        </p>
        <div className="actions">
          <button className="ghost" type="button" disabled={busy} onClick={onCancel}>
            Hủy
          </button>
          <button className={danger ? 'danger' : ''} type="button" disabled={busy} onClick={onConfirm}>
            {busy ? 'Đang xử lý...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

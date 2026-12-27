export default function Pagination({ page, limit, total, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil((total || 0) / (limit || 10)));
  if (total === 0) return null;

  return (
    <div className="pager">
      <button className="ghost sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        ← Trước
      </button>
      <span className="muted small">
        Trang {page} / {totalPages} (tổng {total} mục)
      </span>
      <button className="ghost sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
        Sau →
      </button>
    </div>
  );
}

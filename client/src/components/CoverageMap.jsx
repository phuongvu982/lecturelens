import { formatDuration } from '../constants/labels.js';

export default function CoverageMap({ coverage, segments, onSelectUncovered }) {
  if (!coverage) return null;

  return (
    <div className="card">
      <div className="row-between" style={{ marginBottom: 8 }}>
        <div>
          <h2 style={{ marginBottom: 2 }}>Bản đồ độ phủ buổi học: {coverage.coverage_percent}%</h2>
          <span className="muted small">
            Đã phủ {coverage.covered_segments}/{coverage.total_segments} đoạn (
            {formatDuration(coverage.covered_duration_sec)} / {formatDuration(coverage.total_duration_sec)}) — không tính
            ghi chú Đã loại.
          </span>
        </div>
        <div className="row small muted">
          <span>
            <span style={{ display: 'inline-block', width: 10, height: 10, background: '#10b981', borderRadius: 2 }} />{' '}
            Đã có ghi chú
          </span>
          <span>
            <span style={{ display: 'inline-block', width: 10, height: 10, background: '#fca5a5', borderRadius: 2 }} />{' '}
            Còn trống ({coverage.uncovered_segments_count} đoạn – bấm để thêm ghi chú tay)
          </span>
        </div>
      </div>

      <div className="coverage-strip">
        {segments.map((seg) => (
          <button
            key={seg.id}
            type="button"
            className={`coverage-block ${seg.is_covered ? 'covered' : 'uncovered'}`}
            style={{ flexGrow: Math.max(1, seg.duration_sec || 1) }}
            title={`Đoạn #${seg.seq_index} (${seg.timestamp_label}) — ${
              seg.is_covered ? 'Đã có ghi chú' : 'Còn trống: bấm để thêm ghi chú tay'
            }`}
            onClick={() => onSelectUncovered?.(seg.id)}
          />
        ))}
      </div>
    </div>
  );
}

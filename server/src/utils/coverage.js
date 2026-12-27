/**
 * Tính bản đồ độ phủ của buổi học:
 * Độ phủ = tổng thời lượng các đoạn transcript có ít nhất 1 ghi chú (không tính Đã loại) / tổng thời lượng transcript.
 */
export function computeLessonCoverage(segments, coveredSegmentIdSet) {
  let totalDurationSec = 0;
  let coveredDurationSec = 0;
  let coveredCount = 0;
  const uncoveredSegments = [];

  const enrichedSegments = segments.map((seg) => {
    const dur = Math.max(1, Number(seg.end_sec) - Number(seg.start_sec));
    const isCovered = coveredSegmentIdSet.has(Number(seg.id));
    totalDurationSec += dur;
    if (isCovered) {
      coveredDurationSec += dur;
      coveredCount++;
    } else {
      uncoveredSegments.push({
        id: Number(seg.id),
        seq_index: Number(seg.seq_index),
        start_sec: Number(seg.start_sec),
        end_sec: Number(seg.end_sec),
      });
    }
    return {
      ...seg,
      id: Number(seg.id),
      seq_index: Number(seg.seq_index),
      start_sec: Number(seg.start_sec),
      end_sec: Number(seg.end_sec),
      duration_sec: dur,
      is_covered: isCovered,
    };
  });

  const coveragePercent =
    totalDurationSec > 0 ? Math.round((coveredDurationSec / totalDurationSec) * 1000) / 10 : 0;

  return {
    segments: enrichedSegments,
    coverage: {
      total_duration_sec: totalDurationSec,
      covered_duration_sec: coveredDurationSec,
      coverage_percent: coveragePercent,
      total_segments: segments.length,
      covered_segments: coveredCount,
      uncovered_segments_count: segments.length - coveredCount,
      uncovered_segments: uncoveredSegments,
    },
  };
}

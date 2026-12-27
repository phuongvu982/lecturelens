import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { dashboardApi } from '../api/dashboard.js';
import { notesApi } from '../api/notes.js';
import { errorMessage } from '../api/http.js';

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await dashboardApi.summary());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markDone = async (deadlineNote) => {
    setBusyId(deadlineNote.id);
    setError('');
    try {
      await notesApi.update(deadlineNote.id, { is_done: true });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Xin chào, {user.name}</h1>
          <p className="muted" style={{ margin: 0 }}>
            Tổng quan tiến độ học tập, mức hiểu ghi chú và độ phủ các buổi giảng trên LectureLens.
          </p>
        </div>
        <div className="row">
          <Link to="/courses">
            <button type="button">+ Quản lý môn học</button>
          </Link>
          <Link to="/review?mastery=fuzzy">
            <button type="button" className="ghost">
              Ôn phần Mơ hồ
            </button>
          </Link>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {loading && <div className="card muted">Đang tải dữ liệu thống kê...</div>}

      {!loading && data && (
        <>
          <div className="grid-stats">
            <div className="stat-card">
              <div className="muted small">Ghi chú Mới lưu</div>
              <div className="stat-value">{data.mastery_counts.new}</div>
            </div>
            <div className="stat-card">
              <div className="muted small">Đang Mơ hồ (cần ôn)</div>
              <div className="stat-value" style={{ color: '#c2410c' }}>
                {data.mastery_counts.fuzzy}
              </div>
            </div>
            <div className="stat-card">
              <div className="muted small">Đã hiểu vững</div>
              <div className="stat-value" style={{ color: '#15803d' }}>
                {data.mastery_counts.mastered}
              </div>
            </div>
            <div className="stat-card">
              <div className="muted small">Nháp chờ duyệt</div>
              <div className="stat-value" style={{ color: '#b45309' }}>
                {data.mastery_counts.total_drafts}
              </div>
            </div>
            <div className="stat-card">
              <div className="muted small">Hạn mức AI hôm nay</div>
              <div className="stat-value">
                {data.ai_quota.used_today}/{data.ai_quota.daily_limit}
              </div>
              <div className="muted small">Còn lại {data.ai_quota.remaining} lượt</div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="row-between" style={{ marginBottom: 10 }}>
                <h2>Lời dặn & Hạn sắp đến</h2>
                <Link to="/review?category=reminder_deadline" className="small">
                  Xem tất cả →
                </Link>
              </div>
              {data.upcoming_deadlines.length === 0 ? (
                <div className="empty-state">Không có lời dặn hay hạn nộp nào đang mở.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {data.upcoming_deadlines.map((d) => (
                    <div
                      key={d.id}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: 8,
                        padding: 10,
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 10,
                        alignItems: 'flex-start',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>{d.content}</div>
                        <div className="small muted">
                          {d.course_title} · <Link to={`/lessons/${d.lesson_id}`}>{d.lesson_title}</Link>
                          {d.due_date && (
                            <span className="badge" style={{ marginLeft: 8, background: '#fef2f2', color: '#b91c1c' }}>
                              Hạn: {d.due_date}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="success sm"
                        disabled={busyId === d.id}
                        onClick={() => markDone(d)}
                      >
                        {busyId === d.id ? '...' : 'Xong'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div className="row-between" style={{ marginBottom: 10 }}>
                <h2>Số buổi theo môn học</h2>
                <Link to="/courses" className="small">
                  Tất cả môn →
                </Link>
              </div>
              {data.courses_overview.length === 0 ? (
                <div className="empty-state">
                  Bạn chưa tạo môn học nào. <Link to="/courses">Tạo môn đầu tiên</Link>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Môn học</th>
                        <th>Số buổi</th>
                        <th>Ghi chú duyệt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.courses_overview.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <Link to={`/courses/${c.id}`}>{c.title}</Link>
                          </td>
                          <td>{c.lessons_count}</td>
                          <td>{c.approved_notes_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="card">
            <h2>Độ phủ ghi chú theo từng buổi học</h2>
            {data.lessons_coverage.length === 0 ? (
              <div className="empty-state">Chưa có buổi học nào. Hãy vào một môn học để tải transcript .srt/.vtt.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Buổi học</th>
                      <th>Môn học</th>
                      <th>Ghi chú</th>
                      <th style={{ minWidth: 180 }}>Độ phủ transcript</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.lessons_coverage.map((l) => (
                      <tr key={l.id}>
                        <td>
                          <Link to={`/lessons/${l.id}`}>{l.title}</Link>
                        </td>
                        <td className="muted">{l.course_title}</td>
                        <td>
                          {l.approved_notes_count} duyệt
                          {l.draft_notes_count > 0 && (
                            <span className="badge" style={{ marginLeft: 6, background: '#fef3c7', color: '#92400e' }}>
                              {l.draft_notes_count} nháp
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="row-between small" style={{ marginBottom: 4 }}>
                            <strong>{l.coverage_percent}%</strong>
                          </div>
                          <div className="progress-track">
                            <div className="progress-fill" style={{ width: `${Math.min(100, l.coverage_percent)}%` }} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}

import { query } from '../../config/db.js';

function formatDateOnly(val) {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

export const dashboardRepository = {
  async getSummary(ownerId, aiDailyLimit) {
    const [noteCounts] = await query(
      `SELECT
         SUM(CASE WHEN n.review_status = 'approved' AND n.mastery_status = 'new' THEN 1 ELSE 0 END) AS mastery_new,
         SUM(CASE WHEN n.review_status = 'approved' AND n.mastery_status = 'fuzzy' THEN 1 ELSE 0 END) AS mastery_fuzzy,
         SUM(CASE WHEN n.review_status = 'approved' AND n.mastery_status = 'mastered' THEN 1 ELSE 0 END) AS mastery_mastered,
         SUM(CASE WHEN n.review_status = 'approved' THEN 1 ELSE 0 END) AS total_approved,
         SUM(CASE WHEN n.review_status = 'draft' THEN 1 ELSE 0 END) AS total_drafts
       FROM notes n
       JOIN lessons l ON l.id = n.lesson_id
       JOIN courses c ON c.id = l.course_id
       WHERE c.owner_id = ?`,
      [ownerId],
    );

    const upcomingDeadlines = await query(
      `SELECT
         n.id, n.lesson_id, l.title AS lesson_title, c.id AS course_id, c.title AS course_title,
         n.content, n.due_date, n.is_done
       FROM notes n
       JOIN lessons l ON l.id = n.lesson_id
       JOIN courses c ON c.id = l.course_id
       WHERE c.owner_id = ?
         AND n.category = 'reminder_deadline'
         AND n.review_status = 'approved'
         AND n.is_done = 0
       ORDER BY n.due_date IS NULL ASC, n.due_date ASC, n.created_at DESC
       LIMIT 10`,
      [ownerId],
    );

    const coursesOverview = await query(
      `SELECT
         c.id, c.title,
         (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessons_count,
         (SELECT COUNT(*) FROM notes n JOIN lessons l ON l.id = n.lesson_id WHERE l.course_id = c.id AND n.review_status = 'approved') AS approved_notes_count
       FROM courses c
       WHERE c.owner_id = ?
       ORDER BY c.created_at DESC`,
      [ownerId],
    );

    const lessonsCoverage = await query(
      `SELECT
         l.id, l.course_id, c.title AS course_title, l.title, l.total_duration_sec,
         (SELECT COUNT(*) FROM notes n WHERE n.lesson_id = l.id AND n.review_status = 'approved') AS approved_notes_count,
         (SELECT COUNT(*) FROM notes n WHERE n.lesson_id = l.id AND n.review_status = 'draft') AS draft_notes_count,
         (SELECT COALESCE(SUM(GREATEST(1, ts.end_sec - ts.start_sec)), 0)
          FROM transcript_segments ts
          WHERE ts.lesson_id = l.id
            AND EXISTS (
              SELECT 1 FROM note_sources ns
              JOIN notes n ON n.id = ns.note_id
              WHERE ns.segment_id = ts.id AND n.review_status != 'rejected'
            )) AS covered_duration_sec
       FROM lessons l
       JOIN courses c ON c.id = l.course_id
       WHERE c.owner_id = ?
       ORDER BY l.created_at DESC
       LIMIT 12`,
      [ownerId],
    );

    const [{ ai_used_today }] = await query(
      `SELECT COUNT(*) AS ai_used_today
       FROM ai_jobs
       WHERE user_id = ?
         AND status IN ('running', 'succeeded')
         AND DATE(created_at) = UTC_DATE()`,
      [ownerId],
    );

    const used = Number(ai_used_today || 0);
    const limit = Number(aiDailyLimit || 5);

    return {
      mastery_counts: {
        new: Number(noteCounts?.mastery_new || 0),
        fuzzy: Number(noteCounts?.mastery_fuzzy || 0),
        mastered: Number(noteCounts?.mastery_mastered || 0),
        total_approved: Number(noteCounts?.total_approved || 0),
        total_drafts: Number(noteCounts?.total_drafts || 0),
      },
      upcoming_deadlines: upcomingDeadlines.map((d) => ({
        id: Number(d.id),
        lesson_id: Number(d.lesson_id),
        lesson_title: d.lesson_title,
        course_id: Number(d.course_id),
        course_title: d.course_title,
        content: d.content,
        due_date: formatDateOnly(d.due_date),
        is_done: Boolean(d.is_done),
      })),
      courses_overview: coursesOverview.map((c) => ({
        id: Number(c.id),
        title: c.title,
        lessons_count: Number(c.lessons_count),
        approved_notes_count: Number(c.approved_notes_count),
      })),
      lessons_coverage: lessonsCoverage.map((l) => {
        const totalDur = Number(l.total_duration_sec || 0);
        const covDur = Number(l.covered_duration_sec || 0);
        const pct = totalDur > 0 ? Math.min(100, Math.round((covDur / totalDur) * 1000) / 10) : 0;
        return {
          id: Number(l.id),
          course_id: Number(l.course_id),
          course_title: l.course_title,
          title: l.title,
          approved_notes_count: Number(l.approved_notes_count),
          draft_notes_count: Number(l.draft_notes_count),
          coverage_percent: pct,
        };
      }),
      ai_quota: {
        used_today: used,
        daily_limit: limit,
        remaining: Math.max(0, limit - used),
      },
    };
  },
};

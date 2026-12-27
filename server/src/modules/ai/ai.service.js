import { generateDraftNotesFromSegments } from '../../utils/aiClient.js';
import { lessonsRepository } from '../lessons/lessons.repository.js';
import { CATEGORIES } from '../notes/notes.schema.js';
import { aiRepository } from './ai.repository.js';

const VALID_CATEGORIES = new Set(CATEGORIES);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Lọc nghiêm ngặt kết quả từ AI:
 * Mọi ý không trỏ được ít nhất 1 segment_id thật của đúng buổi học này sẽ bị loại tự động.
 */
export function filterGroundedNotes(candidates, validSegmentIdSet) {
  const validNotes = [];
  let discardedCount = 0;

  if (!Array.isArray(candidates)) {
    return { validNotes: [], discardedCount: 0 };
  }

  for (const raw of candidates) {
    if (!raw || typeof raw !== 'object') {
      discardedCount++;
      continue;
    }
    const category = typeof raw.category === 'string' ? raw.category.trim() : '';
    const content = typeof raw.content === 'string' ? raw.content.trim() : '';
    const explanation = typeof raw.explanation === 'string' ? raw.explanation.trim() : '';
    const rawDue = typeof raw.due_date === 'string' ? raw.due_date.trim() : null;
    const dueDate = rawDue && DATE_RE.test(rawDue) ? rawDue : null;

    const rawSegIds = Array.isArray(raw.segment_ids) ? raw.segment_ids : [];
    const groundedSegIds = [...new Set(rawSegIds.map(Number).filter((id) => validSegmentIdSet.has(id)))];

    if (!VALID_CATEGORIES.has(category) || content.length === 0 || groundedSegIds.length === 0) {
      discardedCount++;
      continue;
    }

    validNotes.push({
      category,
      content: content.slice(0, 2000),
      explanation: explanation.slice(0, 3000),
      due_date: category === 'reminder_deadline' ? dueDate : null,
      segment_ids: groundedSegIds,
    });
  }

  return { validNotes, discardedCount };
}

export const aiService = {
  async startDraftJob(lessonId, userId, dailyLimit, generator = generateDraftNotesFromSegments) {
    const job = await aiRepository.createRunningJobAtomic(lessonId, userId, dailyLimit);

    // Chạy nền (không chặn HTTP response) và tự quản lý lỗi, không để unhandledRejection
    setImmediate(() => {
      this._runJob(job.id, lessonId, generator).catch((err) => {
        console.error('[ai-worker] lỗi ngoài dự kiến:', err);
      });
    });

    return { job };
  },

  async _runJob(jobId, lessonId, generator) {
    try {
      const [lesson, segments] = await Promise.all([
        lessonsRepository.findById(lessonId),
        lessonsRepository.getSegments(lessonId),
      ]);
      if (!lesson || segments.length === 0) {
        throw new Error('Buổi học không có đoạn transcript hợp lệ để tạo bản nháp');
      }

      const validSegIds = new Set(segments.map((s) => Number(s.id)));
      const rawCandidates = await generator(lesson.title, segments);
      const { validNotes, discardedCount } = filterGroundedNotes(rawCandidates, validSegIds);

      await aiRepository.completeJobWithDrafts(jobId, lessonId, validNotes, discardedCount);
    } catch (err) {
      await aiRepository.failJob(jobId, err?.message || 'Lỗi khi gọi dịch vụ AI');
    }
  },

  async getLatestJob(lessonId) {
    return { job: await aiRepository.getLatestByLesson(lessonId) };
  },
};

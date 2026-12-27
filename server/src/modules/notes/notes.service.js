import { AppError } from '../../utils/AppError.js';
import { lessonsRepository } from '../lessons/lessons.repository.js';
import { notesRepository } from './notes.repository.js';

const CATEGORY_LABELS = [
  ['key_point', '1. Ý chính'],
  ['demo_step', '2. Thao tác / Demo'],
  ['reminder_deadline', '3. Lời dặn & Deadline'],
  ['terminology', '4. Thuật ngữ mới'],
];

const MASTERY_LABELS = {
  new: 'Mới lưu',
  fuzzy: 'Mơ hồ',
  mastered: 'Đã hiểu',
};

export const notesService = {
  async list(ownerId, filters) {
    const { data, total } = await notesRepository.listByOwner(ownerId, filters);
    return { data, page: filters.page, limit: filters.limit, total };
  },

  async get(noteId) {
    const note = await notesRepository.findById(noteId);
    if (!note) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy ghi chú');
    return note;
  },

  async createManual(ownerId, lessonId, input) {
    return notesRepository.createManual(ownerId, lessonId, input);
  },

  async update(ownerId, noteId, input) {
    const existing = await notesRepository.findRawById(noteId);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy ghi chú');
    return notesRepository.updateNote(ownerId, noteId, existing, input);
  },

  async updateReviewStatus(noteId, { review_status }) {
    return notesRepository.updateReviewStatus(noteId, review_status);
  },

  async approveAllDrafts(lessonId) {
    const approvedCount = await notesRepository.approveAllDrafts(lessonId);
    return { approved_count: approvedCount };
  },

  async updateMastery(noteId, userId, { mastery_status }) {
    return notesRepository.updateMasteryWithLog(noteId, userId, mastery_status);
  },

  async listReviewLogs(noteId) {
    return notesRepository.listReviewLogs(noteId);
  },

  async remove(noteId) {
    await notesRepository.remove(noteId);
  },

  async exportLessonMarkdown(lessonId) {
    const lesson = await lessonsRepository.findById(lessonId);
    if (!lesson) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy buổi học');

    const notes = await notesRepository.getApprovedForLesson(lessonId);
    if (notes.length === 0) {
      throw new AppError(
        400,
        'NO_APPROVED_NOTES',
        'Buổi học chưa có ghi chú nào ở trạng thái Đã duyệt để xuất Markdown',
      );
    }

    const lines = [
      `# ${lesson.title}`,
      '',
      `- **Môn học:** ${lesson.course_title}`,
      `- **Video gốc:** ${lesson.youtube_url}`,
      `- **Tệp transcript:** ${lesson.transcript_filename}`,
      `- **Số ghi chú đã duyệt:** ${notes.length}`,
      '',
    ];

    for (const [catKey, catTitle] of CATEGORY_LABELS) {
      const group = notes.filter((n) => n.category === catKey);
      if (group.length === 0) continue;
      lines.push(`## ${catTitle}`, '');
      for (const n of group) {
        const sourceLinks = n.sources
          .map((s) => `[${s.timestamp_label}](${s.youtube_timestamp_url})`)
          .join(', ');
        const tagPart = n.tags.length > 0 ? ` — Thẻ: ${n.tags.map((t) => `\`#${t.name}\``).join(' ')}` : '';
        const deadlinePart =
          catKey === 'reminder_deadline'
            ? ` [${n.is_done ? 'x' : ' '}]${n.due_date ? ` (Hạn: ${n.due_date})` : ''}`
            : '';

        lines.push(`- **${n.content}**${deadlinePart}`);
        if (n.explanation) {
          lines.push(`  - *Giải thích:* ${n.explanation}`);
        }
        lines.push(`  - *Nguồn:* ${sourceLinks} | *Mức hiểu:* ${MASTERY_LABELS[n.mastery_status] || n.mastery_status}${tagPart}`);
      }
      lines.push('');
    }

    const filename = `lecturelens-lesson-${lesson.id}.md`;
    return { filename, markdown: lines.join('\n') };
  },
};

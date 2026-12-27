import { AppError } from '../../utils/AppError.js';
import { parseYouTubeUrl, buildYouTubeTimestampUrl } from '../../utils/youtube.js';
import { parseTranscriptFile, formatSeconds } from '../../utils/transcriptParser.js';
import { computeLessonCoverage } from '../../utils/coverage.js';
import { lessonsRepository } from './lessons.repository.js';

export const lessonsService = {
  async listByCourse(courseId, queryParams) {
    const { data, total } = await lessonsRepository.listByCourse(courseId, queryParams);
    return { data, page: queryParams.page, limit: queryParams.limit, total };
  },

  async create(courseId, { title, youtube_url }, file) {
    if (!file) {
      throw new AppError(400, 'MISSING_TRANSCRIPT', 'Vui lòng tải lên tệp transcript (.srt hoặc .vtt)');
    }
    const { youtubeUrl, videoId } = parseYouTubeUrl(youtube_url);
    const content = file.buffer.toString('utf8');
    // Kiểm tra và tách đoạn trước khi chạm vào CSDL (sai định dạng -> không lưu gì)
    const { segments, totalDurationSec } = parseTranscriptFile(file.originalname, content);

    const lessonId = await lessonsRepository.createWithSegments({
      courseId,
      title,
      youtubeUrl,
      youtubeVideoId: videoId,
      transcriptFilename: file.originalname,
      totalDurationSec,
      segments,
    });

    return this.getDetail(lessonId);
  },

  async getDetail(lessonId) {
    const lesson = await lessonsRepository.findById(lessonId);
    if (!lesson) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy buổi học');

    const [rawSegments, coveredIds, latestAiJob] = await Promise.all([
      lessonsRepository.getSegments(lessonId),
      lessonsRepository.getCoveredSegmentIds(lessonId),
      lessonsRepository.getLatestAiJob(lessonId),
    ]);

    const { segments, coverage } = computeLessonCoverage(rawSegments, coveredIds);
    const segmentsWithLinks = segments.map((s) => ({
      ...s,
      timestamp_label: `${formatSeconds(s.start_sec)} - ${formatSeconds(s.end_sec)}`,
      youtube_timestamp_url: buildYouTubeTimestampUrl(lesson.youtube_video_id, s.start_sec),
    }));

    return {
      ...lesson,
      coverage,
      segments: segmentsWithLinks,
      latest_ai_job: latestAiJob,
    };
  },

  async update(lessonId, body) {
    const patch = {};
    if (body.title !== undefined) patch.title = body.title;
    if (body.youtube_url !== undefined) {
      const { youtubeUrl, videoId } = parseYouTubeUrl(body.youtube_url);
      patch.youtubeUrl = youtubeUrl;
      patch.youtubeVideoId = videoId;
    }
    await lessonsRepository.update(lessonId, patch);
    return lessonsRepository.findById(lessonId);
  },

  async remove(lessonId) {
    await lessonsRepository.remove(lessonId);
  },
};

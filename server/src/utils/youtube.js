import { AppError } from './AppError.js';

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Kiểm tra và trích xuất YouTube video ID từ URL hợp lệ.
 * Hỗ trợ youtube.com/watch?v=, youtu.be/, /live/, /shorts/, /embed/.
 */
export function parseYouTubeUrl(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new AppError(400, 'INVALID_YOUTUBE_URL', 'Link YouTube không đúng định dạng URL');
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  let videoId = null;

  if (host === 'youtu.be') {
    videoId = url.pathname.split('/').filter(Boolean)[0] ?? null;
  } else if (host === 'youtube.com') {
    if (url.pathname === '/watch') {
      videoId = url.searchParams.get('v');
    } else {
      const parts = url.pathname.split('/').filter(Boolean);
      if (['embed', 'shorts', 'live', 'v'].includes(parts[0]) && parts[1]) {
        videoId = parts[1];
      }
    }
  } else {
    throw new AppError(400, 'INVALID_YOUTUBE_URL', 'Chỉ hỗ trợ liên kết từ youtube.com hoặc youtu.be');
  }

  if (!videoId || !VIDEO_ID_RE.test(videoId)) {
    throw new AppError(400, 'INVALID_YOUTUBE_URL', 'Không tìm thấy mã video YouTube hợp lệ trong đường dẫn');
  }

  return {
    youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
    videoId,
  };
}

export function buildYouTubeTimestampUrl(videoId, startSec) {
  const sec = Math.max(0, Math.floor(Number(startSec) || 0));
  return `https://www.youtube.com/watch?v=${videoId}&t=${sec}s`;
}

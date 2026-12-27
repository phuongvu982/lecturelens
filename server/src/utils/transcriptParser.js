import path from 'node:path';
import { AppError } from './AppError.js';

const TIME_RE = /^(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})$/;

function parseTimestampToSeconds(raw) {
  const match = TIME_RE.exec(raw.trim());
  if (!match) return null;
  const hours = match[1] !== undefined ? Number(match[1]) : 0;
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const millis = Number(match[4]);
  if (minutes >= 60 || seconds >= 60) return null;
  return Math.round((hours * 3600 + minutes * 60 + seconds + millis / 1000) * 1000) / 1000;
}

function cleanCueText(lines) {
  return lines
    .join(' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parse file transcript .srt hoặc .vtt thành danh sách đoạn chuẩn hóa.
 * Lỗi định dạng sẽ ném AppError(400, 'INVALID_TRANSCRIPT', ...).
 */
export function parseTranscriptFile(filename, content) {
  const ext = path.extname(filename || '').toLowerCase();
  if (!['.srt', '.vtt'].includes(ext)) {
    throw new AppError(400, 'INVALID_TRANSCRIPT', 'Chỉ chấp nhận tệp transcript định dạng .srt hoặc .vtt');
  }

  if (typeof content !== 'string' || content.trim().length === 0) {
    throw new AppError(400, 'INVALID_TRANSCRIPT', 'Tệp transcript rỗng');
  }

  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  if (ext === '.vtt' && !/^WEBVTT(?:\s|$|-)/i.test(normalized.trimStart())) {
    throw new AppError(400, 'INVALID_TRANSCRIPT', 'Tệp .vtt phải bắt đầu bằng tiêu đề WEBVTT');
  }

  const blocks = normalized
    .trim()
    .split(/\n{2,}/)
    .map((b) => b.split('\n').map((l) => l.trim()).filter((l) => l.length > 0))
    .filter((b) => b.length > 0);

  const segments = [];
  let seqIndex = 1;

  for (const lines of blocks) {
    // Bỏ qua block header/NOTE/STYLE/REGION của WebVTT
    if (ext === '.vtt' && (/^WEBVTT/i.test(lines[0]) || /^(NOTE|STYLE|REGION)\b/i.test(lines[0]))) {
      continue;
    }

    const arrowIdx = lines.findIndex((l) => l.includes('-->'));
    if (arrowIdx === -1) {
      throw new AppError(400, 'INVALID_TRANSCRIPT', 'Tệp transcript không đúng cấu trúc mốc thời gian (.srt/.vtt)');
    }

    const timeLine = lines[arrowIdx];
    const parts = timeLine.split('-->');
    if (parts.length !== 2) {
      throw new AppError(400, 'INVALID_TRANSCRIPT', `Dòng mốc thời gian không hợp lệ: "${timeLine}"`);
    }

    const startRaw = parts[0].trim();
    const endRaw = parts[1].trim().split(/\s+/)[0]; // bỏ cue settings phía sau của VTT nếu có
    const startFloat = parseTimestampToSeconds(startRaw);
    const endFloat = parseTimestampToSeconds(endRaw);

    if (startFloat === null || endFloat === null || endFloat <= startFloat) {
      throw new AppError(400, 'INVALID_TRANSCRIPT', `Mốc thời gian không hợp lệ tại đoạn ${seqIndex}: "${timeLine}"`);
    }

    const text = cleanCueText(lines.slice(arrowIdx + 1));
    if (!text) continue;

    const startSec = Math.floor(startFloat);
    const endSec = Math.max(startSec + 1, Math.ceil(endFloat));

    segments.push({
      seqIndex,
      startSec,
      endSec,
      text,
    });
    seqIndex++;
  }

  if (segments.length === 0) {
    throw new AppError(400, 'INVALID_TRANSCRIPT', 'Không đọc được đoạn nội dung hợp lệ nào từ tệp transcript');
  }

  const totalDurationSec = segments.reduce((sum, s) => sum + Math.max(1, s.endSec - s.startSec), 0);

  return { segments, totalDurationSec };
}

export function formatSeconds(totalSec) {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

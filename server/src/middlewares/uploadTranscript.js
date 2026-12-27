import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
});

/**
 * Middleware nhận 1 file transcript (field name: "transcript") vào bộ nhớ RAM.
 * Chuyển lỗi multer sang AppError 400 chuẩn định dạng.
 */
export function uploadTranscript(req, res, next) {
  upload.single('transcript')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError(400, 'FILE_TOO_LARGE', 'Tệp transcript vượt quá giới hạn 5MB'));
      }
      return next(new AppError(400, 'UPLOAD_ERROR', `Lỗi tải tệp lên: ${err.message}`));
    }
    return next(err);
  });
}

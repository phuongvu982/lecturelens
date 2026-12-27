# Tài liệu API – LectureLens (Phase 1)

Tất cả endpoint có tiền tố `/api`. Mọi phản hồi lỗi tuân theo định dạng chuẩn của bộ khung:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Thông báo thân thiện cho người dùng",
    "details": [{ "path": "body.field", "message": "Chi tiết lỗi validate (nếu có)" }]
  }
}
```

## Thứ tự Middleware chuẩn trên Route

Mọi route bảo vệ áp dụng chuỗi middleware theo đúng thứ tự:

```text
requireAuth
  → requireActiveUser
  → requireRole(...roles)          [chỉ gắn trên route vai trò đặc biệt, vd: /api/admin/*]
  → validate({ params })           [kiểm tra :id là số nguyên dương trước khi truy vấn DB]
  → requireOwnership(resourceType) [kiểm tra tồn tại (404) & chủ sở hữu (403); Admin KHÔNG đọc dữ liệu học cá nhân]
  → uploadTranscript               [chỉ gắn trên POST tạo buổi học có tệp .srt/.vtt]
  → validate({ body, query })      [kiểm tra dữ liệu đầu vào bằng zod]
  → aiQuota                        [chỉ gắn trên POST tạo bản nháp AI: chống chạy trùng 409 & kiểm tra hạn mức ngày 429]
  → asyncHandler(controller)
```

---

## 1. Hệ thống & Xác thực (`/api/health`, `/api/auth`)

| Method | Đường dẫn | Middleware | Mô tả |
|---|---|---|---|
| `GET` | `/api/health` | Công khai | Kiểm tra server & kết nối MySQL (`200` hoặc `503 DB_UNAVAILABLE`) |
| `POST` | `/api/auth/register` | `validate(body)` | Đăng ký tài khoản mới (luôn tạo `role='user'`, `is_active=1`, `ai_daily_limit=5`) |
| `POST` | `/api/auth/login` | `validate(body)` | Đăng nhập trả `{ user, token }`. Tài khoản bị khóa trả `403 ACCOUNT_LOCKED` |
| `GET` | `/api/auth/me` | `requireAuth → requireActiveUser` | Lấy thông tin người dùng hiện tại (không trả `password_hash`) |

**Mẫu `POST /api/auth/login`:**
```json
// Request
{ "email": "demo@lecturelens.local", "password": "Demo@12345" }

// Response 200
{
  "user": {
    "id": 2,
    "email": "demo@lecturelens.local",
    "name": "Minh Phương (Demo)",
    "role": "user",
    "is_active": true,
    "ai_daily_limit": 5,
    "created_at": "2026-12-27T06:30:00.000Z"
  },
  "token": "<JWT>"
}
```

---

## 2. Môn học (`/api/courses`)

| Method | Đường dẫn | Middleware | Mô tả |
|---|---|---|---|
| `GET` | `/api/courses` | `requireAuth → requireActiveUser → validate(query)` | Danh sách môn của chính user. Query: `page`, `limit` (≤100), `q`, `sort` (`created_at_desc\|created_at_asc\|title_asc\|title_desc`) |
| `POST` | `/api/courses` | `requireAuth → requireActiveUser → validate(body)` | Tạo môn mới (`{ title, description? }`) → `201` |
| `GET` | `/api/courses/:id` | `... → validate(params) → requireOwnership('course')` | Xem chi tiết môn học |
| `PATCH` | `/api/courses/:id` | `... → validate(params) → requireOwnership('course') → validate(body)` | Cập nhật `title`, `description` |
| `DELETE` | `/api/courses/:id` | `... → validate(params) → requireOwnership('course')` | Xóa môn học (CASCADE buổi học, transcript, ghi chú) → `204` |

---

## 3. Buổi học, Transcript, AI Draft & Export (`/api/courses/:courseId/lessons`, `/api/lessons`)

| Method | Đường dẫn | Middleware | Mô tả |
|---|---|---|---|
| `GET` | `/api/courses/:courseId/lessons` | `requireAuth → requireActiveUser → validate(params) → requireOwnership('course','courseId') → validate(query)` | Danh sách buổi học của môn (phân trang, tìm `q`, sắp xếp `sort`, kèm `coverage_percent`) |
| `POST` | `/api/courses/:courseId/lessons` | `... → requireOwnership('course','courseId') → uploadTranscript → validate(body)` | `multipart/form-data` gồm `title`, `youtube_url`, `transcript` (`.srt`/`.vtt`). Parse kiểm tra trước, hợp lệ mới lưu bằng **Transaction** (`lessons` + `transcript_segments`). Sai định dạng trả `400 INVALID_TRANSCRIPT` và không lưu gì |
| `GET` | `/api/lessons/:id` | `... → validate(params) → requireOwnership('lesson')` | Chi tiết buổi học + danh sách `segments` có link YouTube `?t=...s` + `coverage` (bản đồ độ phủ) + `latest_ai_job` |
| `PATCH` | `/api/lessons/:id` | `... → validate(params) → requireOwnership('lesson') → validate(body)` | Chỉ sửa `title` / `youtube_url` (cấm đổi transcript để không lệch timestamp) |
| `DELETE` | `/api/lessons/:id` | `... → validate(params) → requireOwnership('lesson')` | Xóa buổi học → `204` |
| `POST` | `/api/lessons/:id/notes` | `... → validate(params) → requireOwnership('lesson') → validate(body)` | Tạo ghi chú thủ công (mặc định `review_status='approved'`, bắt buộc `segment_ids.length >= 1` thuộc đúng buổi học). Dùng **Transaction** lưu `notes`, `note_sources`, `note_tags` |
| `POST` | `/api/lessons/:id/notes/approve-all` | `... → validate(params) → requireOwnership('lesson')` | Duyệt nhanh toàn bộ ghi chú `draft` của buổi học → `{ approved_count }` |
| `POST` | `/api/lessons/:id/ai-draft` | `... → validate(params) → requireOwnership('lesson') → aiQuota` | Khởi chạy job AI nền (`202 Accepted`, khóa `FOR UPDATE` chống chạy song song → `409 AI_JOB_IN_PROGRESS`; vượt hạn mức → `429 AI_QUOTA_EXCEEDED`). Tự loại ý không trỏ đúng `segment_id`; khi chạy lại chỉ thay thế nháp AI chưa sửa (`is_edited=0`) trong **Transaction** |
| `GET` | `/api/lessons/:id/ai-jobs/latest` | `... → validate(params) → requireOwnership('lesson')` | Trả trạng thái job AI mới nhất (`running \| succeeded \| failed`, `generated_count`, `discarded_count`, `error_message`) |
| `GET` | `/api/lessons/:id/export-markdown` | `... → validate(params) → requireOwnership('lesson')` | Tải tệp `.md` gồm các ghi chú `approved` chia theo 4 nhóm kèm link timestamp YouTube. Nếu chưa có ghi chú duyệt trả `400 NO_APPROVED_NOTES` |

---

## 4. Ghi chú & Lịch sử ôn tập (`/api/notes`)

| Method | Đường dẫn | Middleware | Mô tả |
|---|---|---|---|
| `GET` | `/api/notes` | `requireAuth → requireActiveUser → validate(query)` | Lọc/tìm kiếm ghi chú xuyên buổi & xuyên môn của chính user. Query: `page`, `limit`, `q`, `course_id`, `lesson_id`, `category`, `review_status`, `mastery_status`, `tag_id`, `is_done`, `sort` |
| `GET` | `/api/notes/:id` | `... → validate(params) → requireOwnership('note')` | Chi tiết 1 ghi chú kèm `sources` & `tags` |
| `PATCH` | `/api/notes/:id` | `... → validate(params) → requireOwnership('note') → validate(body)` | Sửa nội dung, giải thích, nhóm, deadline/`is_done`, nguồn (`segment_ids` ≥ 1), thẻ (`tag_ids`) trong **Transaction**. Sửa bản nháp AI tự đặt `is_edited = 1` |
| `PATCH` | `/api/notes/:id/review-status` | `... → validate(params) → requireOwnership('note') → validate(body)` | Đổi trạng thái duyệt (`draft \| approved \| rejected`) |
| `PATCH` | `/api/notes/:id/mastery` | `... → validate(params) → requireOwnership('note') → validate(body)` | **Transaction**: kiểm tra ghi chú phải `approved` (else `400 NOTE_NOT_APPROVED`), cập nhật `mastery_status` (`new \| fuzzy \| mastered`) và ghi `review_logs` |
| `GET` | `/api/notes/:id/review-logs` | `... → validate(params) → requireOwnership('note')` | Lịch sử các lần thay đổi mức hiểu của ghi chú |
| `DELETE` | `/api/notes/:id` | `... → validate(params) → requireOwnership('note')` | Xóa ghi chú → `204` |

**Mẫu `POST /api/lessons/:id/notes`:**
```json
// Request
{
  "category": "reminder_deadline",
  "content": "Nộp báo cáo Phase 1 kèm ERD và docs/api.md",
  "explanation": "Kiểm tra kỹ 4 kịch bản lỗi demo trước khi nộp.",
  "due_date": "2026-12-28",
  "is_done": false,
  "segment_ids": [6],
  "tag_ids": [1, 4]
}
```

---

## 5. Thẻ cá nhân (`/api/tags`) & Dashboard (`/api/dashboard`)

| Method | Đường dẫn | Middleware | Mô tả |
|---|---|---|---|
| `GET` | `/api/tags` | `requireAuth → requireActiveUser → validate(query)` | Danh sách thẻ cá nhân của user (phân trang, tìm `q`, sắp xếp `sort`, kèm `notes_count`) |
| `POST` | `/api/tags` | `requireAuth → requireActiveUser → validate(body)` | Tạo thẻ mới (`409 TAG_EXISTS` nếu trùng tên) |
| `PATCH` | `/api/tags/:id` | `... → validate(params) → requireOwnership('tag') → validate(body)` | Đổi tên thẻ |
| `DELETE` | `/api/tags/:id` | `... → validate(params) → requireOwnership('tag')` | Xóa thẻ (gỡ khỏi `note_tags`, không xóa ghi chú) → `204` |
| `GET` | `/api/dashboard/summary` | `requireAuth → requireActiveUser` | Tổng hợp thống kê cá nhân: đếm ghi chú theo `mastery_status`, danh sách hạn sắp đến chưa xong, số buổi theo môn, độ phủ từng buổi và hạn mức AI hôm nay |

---

## 6. Quản trị hệ thống (`/api/admin`)

Tất cả route dưới đây gắn `requireAuth → requireActiveUser → requireRole('admin')`. User thường gọi sẽ nhận `403 FORBIDDEN`. Admin chỉ xem số liệu tổng hợp, **không** xem nội dung ghi chú riêng của người học.

| Method | Đường dẫn | Middleware bổ sung | Mô tả |
|---|---|---|---|
| `GET` | `/api/admin/stats` | *(router-level)* | Thống kê tổng hợp: tổng user/hoạt động/khóa, tổng môn/buổi/ghi chú, lượt AI hôm nay/thành công/thất bại |
| `GET` | `/api/admin/users` | `validate(query)` | Danh sách tài khoản (phân trang, tìm `q`, lọc `role`/`status`, sắp xếp `sort`, kèm `ai_used_today`) |
| `PATCH` | `/api/admin/users/:id/status` | `validate(params, body)` | Khóa / mở khóa tài khoản (`{ is_active: boolean }`). Cấm Admin tự khóa chính mình (`400 CANNOT_LOCK_SELF`) |
| `PATCH` | `/api/admin/users/:id/quota` | `validate(params, body)` | Điều chỉnh hạn mức AI/ngày (`{ ai_daily_limit: 0..100 }`) |

---

## Mã lỗi chuẩn thường gặp

| HTTP | Code | Ý nghĩa |
|---|---|---|
| `400` | `VALIDATION_ERROR`, `INVALID_TRANSCRIPT`, `INVALID_YOUTUBE_URL`, `INVALID_SOURCE_SEGMENTS`, `NOTE_NOT_APPROVED`, `NO_APPROVED_NOTES`, `CANNOT_LOCK_SELF` | Dữ liệu đầu vào hoặc điều kiện nghiệp vụ không hợp lệ |
| `401` | `UNAUTHORIZED`, `INVALID_CREDENTIALS` | Thiếu, sai hoặc hết hạn JWT; sai email/mật khẩu |
| `403` | `FORBIDDEN`, `ACCOUNT_LOCKED` | Sai vai trò, truy cập dữ liệu người khác, hoặc tài khoản bị khóa |
| `404` | `NOT_FOUND` | Không tìm thấy tài nguyên hoặc endpoint |
| `409` | `EMAIL_TAKEN`, `TAG_EXISTS`, `AI_JOB_IN_PROGRESS` | Trùng dữ liệu hoặc buổi học đang có lượt AI chạy nền |
| `429` | `AI_QUOTA_EXCEEDED` | Hết hạn mức gọi AI trong ngày |
| `503` | `DB_UNAVAILABLE` | Không kết nối được MySQL |

# LectureLens – Web Portal hỗ trợ hiểu và ôn tập bài giảng video dài (Phase 1)

**LectureLens** là ứng dụng web full-stack (React Vite + Node.js Express ESM + MySQL 8 `mysql2` thuần) giúp người tự học chuyển đổi transcript bài giảng video dài (`.srt`/`.vtt` + link YouTube) thành ghi chú ôn tập có cấu trúc **4 nhóm cố định**, bắt buộc **gắn nguồn timestamp đối chiếu**, có **bản đồ độ phủ buổi học**, **theo dõi mức hiểu kèm lịch sử**, và **xuất Markdown**.

Dự án được xây dựng trực tiếp trên bộ khung `base_react_express` và tuân thủ đầy đủ yêu cầu trong `requirement.md`.

---

## 1. Tính năng chính & Kịch bản Demo (Mục 5.4)

### Tính năng chính (Core Feature)
**Luồng học và ôn tập khép kín từ transcript của một buổi giảng:**
1. Tạo/chọn **Môn học** → tạo **Buổi học** bằng link YouTube + tải tệp `.srt`/`.vtt` (kiểm tra định dạng & tách đoạn bằng **Transaction**).
2. Bấm **"Tạo bản nháp bằng AI"** chạy nền (kiểm soát hạn mức ngày + chống chạy song song; tự động loại các ý AI không trỏ được đoạn transcript thật; tạo lại chỉ thay thế nháp AI chưa chỉnh sửa).
3. Xem **Bản đồ độ phủ buổi học** (tỷ lệ `%` đoạn đã có ghi chú, không tính `Đã loại`), bấm trực tiếp vào đoạn còn trống để **thêm ghi chú thủ công** (mặc định `Đã duyệt`), hoặc sửa / loại / **Duyệt nhanh tất cả**.
4. Bấm mốc **timestamp** trên ghi chú để mở đúng giây trên video YouTube gốc; đánh dấu mức hiểu **Mới lưu / Mơ hồ / Đã hiểu** (lưu trạng thái + ghi `review_logs` trong **Transaction**); lọc phần **Mơ hồ** ở trang **Ôn tập** xuyên môn.
5. **Xuất Markdown** (`.md`) các ghi chú đã duyệt chia theo 4 nhóm cố định và kiểm tra số liệu tổng hợp trên **Dashboard**.

*(Nếu chưa cấu hình `AI_API_KEY` hoặc hết hạn mức AI, người học vẫn dùng trọn vẹn toàn bộ luồng bằng ghi chú thủ công và dữ liệu seed có sẵn.)*

### Kịch bản Demo bắt buộc
1. **Luồng chính (Vai trò `user` – `demo@lecturelens.local`):**
   - Đăng nhập → xem Dashboard → vào môn học → tạo buổi mới với tệp mẫu `samples/sample_valid.srt` + link YouTube `https://www.youtube.com/watch?v=dQw4w9WgXcQ`.
   - Bấm **Tạo bản nháp bằng AI** (hoặc mở buổi học seed có sẵn) → xem bản đồ độ phủ → bấm đoạn còn trống để thêm 1 ghi chú tay → bấm **Duyệt nhanh tất cả** → đổi mức hiểu sang **Mơ hồ** rồi **Đã hiểu** và mở **Lịch sử ôn** → vào trang **Ôn tập** lọc **Mơ hồ** → quay lại buổi học bấm **Xuất Markdown**.
2. **Luồng quản trị (Vai trò `admin` – `admin@lecturelens.local`):**
   - Đăng nhập Admin → mở trang **Quản trị** → xem thống kê tổng hợp → chỉnh hạn mức AI/ngày của `demo@lecturelens.local` → khóa rồi mở khóa tài khoản `student2@lecturelens.local`.
3. **4 tình huống lỗi demo (kiểm chứng trực tiếp):**
   - **Lỗi 1 – File transcript sai định dạng:** Tải tệp `samples/sample_invalid.txt` → server trả `400 INVALID_TRANSCRIPT`, UI báo lỗi rõ, CSDL không lưu buổi học rác.
   - **Lỗi 2 – Bấm "Tạo bản nháp AI" 2 lần liên tiếp:** UI khóa nút ngay lập tức; nếu gửi 2 request song song qua API → request thứ 2 trả `409 AI_JOB_IN_PROGRESS`, không sinh trùng job hay ghi chú.
   - **Lỗi 3 – AI lỗi giữa chừng:** Để trống hoặc nhập sai `AI_API_KEY` → job AI ghi trạng thái `failed` kèm thông báo rõ, toàn bộ ghi chú cũ trong CSDL giữ nguyên vẹn, người dùng có thể thử lại hoặc thêm ghi chú thủ công.
   - **Lỗi 4 – Truy cập chéo tài khoản & sai quyền (test trực tiếp bằng `curl`/Postman):**
     - Không gửi token gọi `/api/courses` → `401 UNAUTHORIZED`.
     - Token `demo@lecturelens.local` (`user`) gọi `GET /api/admin/stats` → `403 FORBIDDEN`.
     - Token `demo@lecturelens.local` gọi `GET /api/courses/<courseId_của_student2>` hoặc `GET /api/notes/<noteId_của_student2>` → `403 FORBIDDEN`.
     - Token `admin@lecturelens.local` gọi `GET /api/notes/<noteId_của_demo>` → `403 FORBIDDEN` (Admin không đọc ghi chú cá nhân của học viên).

---

## 2. Công nghệ, Thư viện thêm & Thay đổi so với Base

- **Stack giữ nguyên theo base:** React 18 (Vite), React Router 6, Axios; Node.js ≥ 20 + Express (ESM); MySQL 8+ (`mysql2` SQL thuần, 100% truy vấn tham số `?`); `zod`; JWT + `bcryptjs`.
- **Thư viện cài thêm:**
  - `multer` (workspace `server`): nhận tệp `.srt`/`.vtt` từ `multipart/form-data` vào bộ nhớ RAM (`memoryStorage`, giới hạn 5MB), không lưu tệp rác lên ổ đĩa.
  - Gọi API mô hình AI dùng trực tiếp `fetch` có sẵn của Node.js ≥ 20 (không cài thêm SDK nặng).
- **Mở rộng có chủ đích trên phần lõi base:**
  - `server/src/config/env.js`: bổ sung cấu hình tùy chọn cho AI (`AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_TIMEOUT_MS`), hỗ trợ chuyển đổi linh hoạt giữa **Gemini 2.5 Flash** (mặc định) và **OpenAI GPT-4o mini** chỉ bằng 1 dòng trong `server/.env`.
  - `server/src/modules/auth/*` và `users.repository.js`: mở rộng trả về `role`, `is_active`, `ai_daily_limit` (chặn đăng nhập nếu tài khoản bị khóa `403 ACCOUNT_LOCKED`, tuyệt đối không trả `password_hash`).
  - Đã xóa hoàn toàn module mẫu `items` (và thêm migration `008_drop_items.sql` để giữ lịch sử migration sạch).

---

## 3. Tài liệu kỹ thuật

- **Sơ đồ ERD (chuẩn 3NF, 10 bảng, 2 quan hệ M:N):** [docs/erd.png](docs/erd.png)
- **Tài liệu API & chuỗi Middleware:** [docs/api.md](docs/api.md)
- **Tệp mẫu kiểm thử upload:** `samples/sample_valid.srt` và `samples/sample_invalid.txt`

---

## 4. Cài đặt và Chạy trên máy sạch

### Yêu cầu môi trường
- **Node.js ≥ 20** (`node -v`)
- **MySQL 8+** đang chạy trên máy (cổng mặc định `3306`) và đã tạo sẵn 1 database rỗng:
  ```sql
  CREATE DATABASE lecturelens CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  ```

### Các bước chạy lần đầu
```bash
# 1. Cài dependencies cho cả client và server
npm install

# 2. Tạo file cấu hình server/.env từ mẫu
cp server/.env.example server/.env
# Mở server/.env, điền DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME=lecturelens
# và JWT_SECRET (chuỗi ngẫu nhiên dài).
# (Tùy chọn) Điền AI_API_KEY để bật tính năng Tạo bản nháp bằng AI:
#   - Mặc định Gemini: AI_PROVIDER=gemini, AI_MODEL=gemini-2.5-flash
#   - Hoặc OpenAI:    AI_PROVIDER=openai, AI_MODEL=gpt-4o-mini

# 3. Chạy migration tạo đầy đủ bảng (001 → 008)
npm run migrate

# 4. Nạp dữ liệu mẫu demo (chạy lại nhiều lần không lỗi)
npm run seed

# 5. Chạy đồng thời server (:4000) và client (:5173)
npm run dev
```

Mở trình duyệt tại **http://localhost:5173** (kiểm tra kết nối DB tại **http://localhost:4000/api/health**).

### Các lệnh hữu ích
| Lệnh | Tác dụng |
|---|---|
| `npm run dev` | Chạy đồng thời Express server (`:4000`) và Vite client (`:5173`) |
| `npm run migrate` | Chạy các file SQL migration chưa áp dụng trong `server/migrations/` |
| `npm run seed` | Nạp dữ liệu mẫu idempotent cho 3 tài khoản demo |
| `npm run build` | Build production frontend vào `client/dist` |
| `npm run start` | Chạy server production (không watch) |

---

## 5. Tài khoản Demo (chỉ dùng cho môi trường học tập / demo)

> **Lưu ý:** Các tài khoản dưới đây được tạo bởi `npm run seed` và chỉ phục vụ chạy thử, chấm bài trên môi trường cục bộ.

| Vai trò | Email | Mật khẩu | Mục đích demo |
|---|---|---|---|
| **Admin** (`admin`) | `admin@lecturelens.local` | `Admin@12345` | Quản trị hệ thống: thống kê, khóa/mở tài khoản, chỉnh hạn mức AI |
| **Học viên A** (`user`) | `demo@lecturelens.local` | `Demo@12345` | Tài khoản chính có sẵn 2 môn, 2 buổi học, ghi chú 4 nhóm, thẻ, lịch sử ôn |
| **Học viên B** (`user`) | `student2@lecturelens.local` | `Student@12345` | Dùng để kiểm thử truy cập chéo bị chặn `403` và kiểm thử khóa tài khoản |

---

## 6. Cách lấy tệp transcript `.srt` / `.vtt` & Lưu ý quyền riêng tư

- **Cách lấy transcript:**
  - Từ video YouTube có phụ đề: dùng công cụ xuất phụ đề `.srt`/`.vtt` hoặc `yt-dlp --write-auto-sub --sub-format vtt --skip-download <url>`.
  - Hoặc dùng ngay 2 tệp mẫu có sẵn trong thư mục `samples/` (`sample_valid.srt` và `sample_invalid.txt`) để kiểm thử nhanh.
- **Quyền riêng tư:** Khi người dùng chủ động bấm **"Tạo bản nháp bằng AI"**, nội dung văn bản của tệp transcript buổi học đó sẽ được server gửi tới nhà cung cấp AI đã cấu hình (`AI_PROVIDER`: Google Gemini hoặc OpenAI). Khuyến nghị chỉ tải lên bài giảng tự tạo hoặc nội dung được phép sử dụng.

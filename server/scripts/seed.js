import bcrypt from 'bcryptjs';

const ACCOUNTS = [
  { email: 'admin@lecturelens.local', password: 'Admin@12345', name: 'Quản trị viên LectureLens', role: 'admin', aiDailyLimit: 20 },
  { email: 'demo@lecturelens.local', password: 'Demo@12345', name: 'Minh Phương (Demo)', role: 'user', aiDailyLimit: 5 },
  { email: 'student2@lecturelens.local', password: 'Student@12345', name: 'Học viên B (Test 403)', role: 'user', aiDailyLimit: 5 },
];

async function upsertUser(pool, account) {
  const [existing] = await pool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [account.email]);
  if (existing.length > 0) return existing[0].id;
  const hash = await bcrypt.hash(account.password, 10);
  const [res] = await pool.query(
    'INSERT INTO users (email, password_hash, name, role, is_active, ai_daily_limit) VALUES (?, ?, ?, ?, 1, ?)',
    [account.email, hash, account.name, account.role, account.aiDailyLimit],
  );
  return res.insertId;
}

async function seedDemoData(pool, demoUserId) {
  const [existingCourses] = await pool.query('SELECT id FROM courses WHERE owner_id = ? LIMIT 1', [demoUserId]);
  if (existingCourses.length > 0) {
    console.log('seed: dữ liệu mẫu cho demo@lecturelens.local đã tồn tại, bỏ qua');
    return;
  }

  // Tạo 2 môn học
  const [c1] = await pool.query(
    'INSERT INTO courses (owner_id, title, description) VALUES (?, ?, ?)',
    [demoUserId, 'AI-Driven SDLC & Full-Stack Web', 'Môn học xây dựng ứng dụng React + Express + MySQL theo quy trình phát triển phần mềm có hỗ trợ AI.'],
  );
  const [c2] = await pool.query(
    'INSERT INTO courses (owner_id, title, description) VALUES (?, ?, ?)',
    [demoUserId, 'Cơ sở dữ liệu & SQL Thực chiến', 'Thiết kế CSDL chuẩn 3NF, đánh chỉ mục (index) và xử lý transaction trong MySQL 8.'],
  );

  // Tạo 4 thẻ mẫu
  const tagNames = ['quan-trọng', 'thi-cuối-kỳ', 'backend', 'deadline'];
  const tagIds = {};
  for (const name of tagNames) {
    const [t] = await pool.query('INSERT INTO tags (owner_id, name) VALUES (?, ?)', [demoUserId, name]);
    tagIds[name] = t.insertId;
  }

  // Buổi 1 (thuộc Môn 1): có đủ 4 nhóm ghi chú + nháp + đã duyệt + mơ hồ + review_logs + ai_jobs
  const [l1] = await pool.query(
    `INSERT INTO lessons (course_id, title, youtube_url, youtube_video_id, transcript_filename, total_duration_sec)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [c1.insertId, 'Buổi 1: Middleware, Phân quyền & Transaction trong Express', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ', 'buoi1_express_middleware.srt', 600],
  );

  const l1Segments = [
    [1, 0, 90, 'Giới thiệu kiến trúc phân tầng Express: Routes chỉ khai báo đường dẫn và middleware, không chứa logic nghiệp vụ.'],
    [2, 90, 180, 'Phân biệt Authentication (401 - bạn là ai) và Authorization (403 - bạn có quyền làm thao tác này không).'],
    [3, 180, 270, 'Demo tạo middleware requireRole(...roles) gắn ngay sau requireAuth để kiểm tra quyền trên route, tránh viết if lặp lại ở controller.'],
    [4, 270, 360, 'Thuật ngữ ACID trong Transaction: Atomicity đảm bảo hoặc lưu tất cả, hoặc rollback hoàn toàn khi có lỗi giữa chừng.'],
    [5, 360, 480, 'Cách kiểm tra quyền sở hữu tài nguyên (ownership) qua middleware riêng trước khi cho phép đọc, sửa hoặc xóa bản ghi.'],
    [6, 480, 600, 'Lời dặn: Hoàn thành thiết kế ERD chuẩn 3NF và nộp báo cáo Phase 1 trước ngày 28/12/2026. Nhớ chạy thử kịch bản lỗi trước khi demo.'],
  ];
  const l1SegIds = [];
  for (const [seq, start, end, text] of l1Segments) {
    const [s] = await pool.query(
      'INSERT INTO transcript_segments (lesson_id, seq_index, start_sec, end_sec, text) VALUES (?, ?, ?, ?, ?)',
      [l1.insertId, seq, start, end, text],
    );
    l1SegIds.push(s.insertId);
  }

  // Ghi chú cho Buổi 1 (cố ý để trống đoạn 5 [360..480] để bản đồ độ phủ hiển thị khoảng trống ~80% cho demo thêm ghi chú tay!)
  const l1Notes = [
    {
      category: 'key_point',
      content: 'Phân biệt rõ mã lỗi 401 (chưa xác thực) và 403 (đã đăng nhập nhưng không đủ quyền).',
      explanation: 'Khi thiếu hoặc sai JWT thì trả 401 để frontend đẩy về trang đăng nhập; khi sai role hoặc xem dữ liệu người khác thì trả 403.',
      dueDate: null,
      isDone: 0,
      reviewStatus: 'approved',
      masteryStatus: 'mastered',
      origin: 'manual',
      segIndexes: [1],
      tags: ['quan-trọng', 'backend'],
    },
    {
      category: 'demo_step',
      content: 'Viết middleware requireRole(...roles) và gắn ở tầng Route sau requireAuth.',
      explanation: 'Giúp tập trung logic phân quyền tại một chỗ, tránh kiểm tra quyền rải rác bên trong từng controller.',
      dueDate: null,
      isDone: 0,
      reviewStatus: 'approved',
      masteryStatus: 'fuzzy',
      origin: 'ai',
      segIndexes: [2],
      tags: ['backend'],
    },
    {
      category: 'terminology',
      content: 'Atomicity (Tính nguyên tử trong ACID Transaction)',
      explanation: 'Một nghiệp vụ gồm nhiều câu lệnh SQL phải thành công cùng nhau hoặc rollback sạch sẽ nếu một bước thất bại.',
      dueDate: null,
      isDone: 0,
      reviewStatus: 'approved',
      masteryStatus: 'fuzzy',
      origin: 'ai',
      segIndexes: [3],
      tags: ['thi-cuối-kỳ'],
    },
    {
      category: 'reminder_deadline',
      content: 'Hoàn thành ERD chuẩn 3NF và nộp báo cáo Phase 1 đúng hạn.',
      explanation: 'Kiểm tra kỹ 3 tình huống lỗi demo và đảm bảo xóa module items mẫu trước khi nộp.',
      dueDate: '2026-12-28',
      isDone: 0,
      reviewStatus: 'approved',
      masteryStatus: 'new',
      origin: 'manual',
      segIndexes: [5],
      tags: ['deadline', 'quan-trọng'],
    },
    {
      category: 'key_point',
      content: 'Tầng Routes chỉ khai báo đường dẫn và chuỗi middleware, tách biệt khỏi Service/Repository.',
      explanation: 'Bản nháp AI tạo sẵn để người học thử thao tác Sửa / Duyệt nhanh hoặc Loại.',
      dueDate: null,
      isDone: 0,
      reviewStatus: 'draft',
      masteryStatus: 'new',
      origin: 'ai',
      segIndexes: [0],
      tags: ['backend'],
    },
  ];

  const insertedL1NoteIds = [];
  for (const n of l1Notes) {
    const [nr] = await pool.query(
      `INSERT INTO notes (lesson_id, category, content, explanation, due_date, is_done, review_status, mastery_status, origin, is_edited)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [l1.insertId, n.category, n.content, n.explanation, n.dueDate, n.isDone, n.reviewStatus, n.masteryStatus, n.origin],
    );
    insertedL1NoteIds.push(nr.insertId);
    for (const idx of n.segIndexes) {
      await pool.query('INSERT INTO note_sources (note_id, segment_id) VALUES (?, ?)', [nr.insertId, l1SegIds[idx]]);
    }
    for (const tName of n.tags) {
      await pool.query('INSERT INTO note_tags (note_id, tag_id) VALUES (?, ?)', [nr.insertId, tagIds[tName]]);
    }
  }

  // Review logs mẫu
  await pool.query(
    'INSERT INTO review_logs (note_id, user_id, from_status, to_status) VALUES (?, ?, ?, ?), (?, ?, ?, ?), (?, ?, ?, ?)',
    [
      insertedL1NoteIds[0], demoUserId, 'new', 'fuzzy',
      insertedL1NoteIds[0], demoUserId, 'fuzzy', 'mastered',
      insertedL1NoteIds[1], demoUserId, 'new', 'fuzzy',
    ],
  );

  // AI job mẫu đã thành công (tạo ngày hôm qua để không tốn quota demo hôm nay)
  await pool.query(
    `INSERT INTO ai_jobs (lesson_id, user_id, status, generated_count, discarded_count, started_at, finished_at, created_at)
     VALUES (?, ?, 'succeeded', 3, 1, DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY))`,
    [l1.insertId, demoUserId],
  );

  // Buổi 2 (thuộc Môn 2)
  const [l2] = await pool.query(
    `INSERT INTO lessons (course_id, title, youtube_url, youtube_video_id, transcript_filename, total_duration_sec)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [c2.insertId, 'Buổi 1: Chuẩn hóa 3NF & Đánh Index cho Khóa ngoại', 'https://www.youtube.com/watch?v=9bZkp7q19f0', '9bZkp7q19f0', 'buoi1_sql_3nf.vtt', 360],
  );
  const l2Segments = [
    [1, 0, 120, 'Chuẩn 3NF yêu cầu không có phụ thuộc bắc cầu giữa các thuộc tính không khóa.'],
    [2, 120, 240, 'Mọi cột khóa ngoại nên có chỉ mục (INDEX) để tăng tốc lệnh JOIN và kiểm tra xóa CASCADE.'],
    [3, 240, 360, 'Bài tập về nhà: Vẽ sơ đồ ERD gồm ít nhất 4 bảng nghiệp vụ và 1 quan hệ nhiều-nhiều, nộp ngày 30/12/2026.'],
  ];
  const l2SegIds = [];
  for (const [seq, start, end, text] of l2Segments) {
    const [s] = await pool.query(
      'INSERT INTO transcript_segments (lesson_id, seq_index, start_sec, end_sec, text) VALUES (?, ?, ?, ?, ?)',
      [l2.insertId, seq, start, end, text],
    );
    l2SegIds.push(s.insertId);
  }
  const [l2n1] = await pool.query(
    `INSERT INTO notes (lesson_id, category, content, explanation, due_date, is_done, review_status, mastery_status, origin)
     VALUES (?, 'reminder_deadline', ?, ?, '2026-12-30', 0, 'approved', 'new', 'manual')`,
    [l2.insertId, 'Vẽ sơ đồ ERD tối thiểu 4 bảng nghiệp vụ và 1 quan hệ M:N.', 'Xuất ra file docs/erd.png khớp đúng với các file SQL migration.'],
  );
  await pool.query('INSERT INTO note_sources (note_id, segment_id) VALUES (?, ?)', [l2n1.insertId, l2SegIds[2]]);
  await pool.query('INSERT INTO note_tags (note_id, tag_id) VALUES (?, ?)', [l2n1.insertId, tagIds['deadline']]);

  console.log('seed: đã tạo dữ liệu mẫu hoàn chỉnh cho demo@lecturelens.local');
}

async function seedStudent2Data(pool, student2Id) {
  const [existing] = await pool.query('SELECT id FROM courses WHERE owner_id = ? LIMIT 1', [student2Id]);
  if (existing.length > 0) return;

  const [c] = await pool.query(
    'INSERT INTO courses (owner_id, title, description) VALUES (?, ?, ?)',
    [student2Id, 'Môn học riêng của Học viên B', 'Dữ liệu riêng tư dùng để kiểm thử phân quyền sở hữu (User A truy cập bị 403).'],
  );
  const [l] = await pool.query(
    `INSERT INTO lessons (course_id, title, youtube_url, youtube_video_id, transcript_filename, total_duration_sec)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [c.insertId, 'Buổi học riêng tư của Học viên B', 'https://youtu.be/dQw4w9WgXcQ', 'dQw4w9WgXcQ', 'private_b.srt', 120],
  );
  const [s] = await pool.query(
    'INSERT INTO transcript_segments (lesson_id, seq_index, start_sec, end_sec, text) VALUES (?, 1, 0, 120, ?)',
    [l.insertId, 'Nội dung transcript riêng tư của học viên B.'],
  );
  const [n] = await pool.query(
    `INSERT INTO notes (lesson_id, category, content, explanation, review_status, mastery_status, origin)
     VALUES (?, 'key_point', ?, ?, 'approved', 'new', 'manual')`,
    [l.insertId, 'Ghi chú riêng tư của Học viên B', 'Tài khoản khác và Admin đều không được đọc ghi chú này.'],
  );
  await pool.query('INSERT INTO note_sources (note_id, segment_id) VALUES (?, ?)', [n.insertId, s.insertId]);
  console.log('seed: đã tạo dữ liệu riêng cho student2@lecturelens.local');
}

let pool;
try {
  ({ pool } = await import('../src/config/db.js'));
  const ids = {};
  for (const acc of ACCOUNTS) {
    ids[acc.email] = await upsertUser(pool, acc);
  }
  await seedDemoData(pool, ids['demo@lecturelens.local']);
  await seedStudent2Data(pool, ids['student2@lecturelens.local']);
  console.log('seed: hoàn tất (admin@lecturelens.local / Admin@12345, demo@lecturelens.local / Demo@12345, student2@lecturelens.local / Student@12345)');
} catch (err) {
  console.error(`[seed] thất bại: ${err.message || err.code || String(err)}`);
  process.exitCode = 1;
} finally {
  await pool?.end();
}

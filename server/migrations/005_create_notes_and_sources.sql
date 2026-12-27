CREATE TABLE notes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  lesson_id BIGINT UNSIGNED NOT NULL,
  category ENUM('key_point', 'demo_step', 'reminder_deadline', 'terminology') NOT NULL,
  content TEXT NOT NULL,
  explanation TEXT NULL,
  due_date DATE NULL,
  is_done TINYINT(1) NOT NULL DEFAULT 0,
  review_status ENUM('draft', 'approved', 'rejected') NOT NULL DEFAULT 'approved',
  mastery_status ENUM('new', 'fuzzy', 'mastered') NOT NULL DEFAULT 'new',
  origin ENUM('manual', 'ai') NOT NULL DEFAULT 'manual',
  is_edited TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notes_lesson_review_mastery (lesson_id, review_status, mastery_status),
  KEY idx_notes_category_due_done (category, due_date, is_done),
  CONSTRAINT fk_notes_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE note_sources (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  note_id BIGINT UNSIGNED NOT NULL,
  segment_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_note_sources_note_segment (note_id, segment_id),
  KEY idx_note_sources_segment (segment_id),
  CONSTRAINT fk_note_sources_note FOREIGN KEY (note_id) REFERENCES notes (id) ON DELETE CASCADE,
  CONSTRAINT fk_note_sources_segment FOREIGN KEY (segment_id) REFERENCES transcript_segments (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

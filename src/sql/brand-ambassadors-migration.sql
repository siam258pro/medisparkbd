-- Brand Ambassador Management (Admin Panel → Brand Ambassador).
-- Session-based relationship to EXISTING registered users (`students.uid`).
-- - One student can belong to many sessions.
-- - One session can contain many students.
-- - The unique key prevents duplicate (session, student) pairs.
-- - Deleting a membership never touches the `students` row.

CREATE TABLE IF NOT EXISTS brand_ambassador_sessions (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  name VARCHAR(128) NOT NULL,
  start_year INT NOT NULL,
  end_year INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY brand_ambassador_sessions_years_unique (start_year, end_year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS brand_ambassador_members (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  session_id VARCHAR(64) NOT NULL,
  student_uid VARCHAR(191) NOT NULL,
  added_by_uid VARCHAR(191) NOT NULL DEFAULT '',
  added_by_email VARCHAR(191) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY brand_ambassador_members_session_student_unique (session_id, student_uid),
  KEY brand_ambassador_members_session_idx (session_id),
  CONSTRAINT brand_ambassador_members_session_fk
    FOREIGN KEY (session_id) REFERENCES brand_ambassador_sessions (id) ON DELETE CASCADE,
  CONSTRAINT brand_ambassador_members_student_fk
    FOREIGN KEY (student_uid) REFERENCES students (uid) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO brand_ambassador_sessions (id, name, start_year, end_year) VALUES
  ('2026-2027', 'Session 2026–2027', 2026, 2027),
  ('2027-2028', 'Session 2027–2028', 2027, 2028),
  ('2028-2029', 'Session 2028–2029', 2028, 2029),
  ('2029-2030', 'Session 2029–2030', 2029, 2030),
  ('2030-2031', 'Session 2030–2031', 2030, 2031);

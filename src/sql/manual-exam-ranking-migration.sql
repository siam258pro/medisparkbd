-- Feature: Manual Exam Ranking Management
-- Isolated from automatic exam_results / exam_rankings tables so neither can overwrite the other.

CREATE TABLE IF NOT EXISTS manual_exam_ranking_settings (
  exam_id VARCHAR(64) NOT NULL PRIMARY KEY,
  enabled TINYINT(1) NOT NULL DEFAULT 0,
  updated_by VARCHAR(128) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS manual_exam_rankings (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  exam_id VARCHAR(64) NOT NULL,
  student_name VARCHAR(255) NOT NULL,
  institution VARCHAR(255) NULL,
  roll_number VARCHAR(100) NULL,
  total_marks DECIMAL(8,2) NULL,
  obtained_marks DECIMAL(8,2) NOT NULL,
  manual_rank INT NULL,
  additional_info TEXT NULL,
  created_by VARCHAR(128) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_manual_rankings_exam_marks (exam_id, obtained_marks DESC, id ASC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

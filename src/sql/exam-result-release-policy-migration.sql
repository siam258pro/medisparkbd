-- Admin-controlled Result Release Policy for Mega / Paid / Gift Exams.
-- 'immediate' (default): students see result immediately after submission.
-- 'after_exam_end': students cannot view result or answer sheet until ends_at passes (or exam is closed).

ALTER TABLE exams
  ADD COLUMN IF NOT EXISTS result_release_policy VARCHAR(32) NOT NULL DEFAULT 'immediate' AFTER ends_at;

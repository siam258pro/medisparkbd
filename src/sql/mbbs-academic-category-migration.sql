-- Add MBBS Academic as the first main course category and enforce the
-- canonical category order: MBBS Academic, Medical Admission, HSC, SSC,
-- University Admission. Existing category rows are preserved; no existing
-- category is renamed or removed.
ALTER TABLE catalog_courses
  MODIFY COLUMN category ENUM('MBBS Academic','SSC Academic','HSC Academic','Medical Admission','Varsity Admission') NOT NULL DEFAULT 'HSC Academic';

INSERT INTO course_categories
  (id, slug, name, description, href, is_active, sort_order)
VALUES
  (
    'category-mbbs-academic',
    'mbbs-academic',
    'MBBS Academic',
    'MBBS academic learning support — subject-wise courses, study resources and mentorship for medical students.',
    '/courses/mbbs-academic',
    1,
    1
  )
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  href = VALUES(href),
  is_active = 1,
  sort_order = 1;

UPDATE course_categories SET sort_order = 2 WHERE LOWER(slug) = 'medical';
UPDATE course_categories SET sort_order = 3 WHERE LOWER(slug) = 'hsc';
UPDATE course_categories SET sort_order = 4 WHERE LOWER(slug) = 'ssc';
UPDATE course_categories SET sort_order = 5 WHERE LOWER(slug) = 'varsity';

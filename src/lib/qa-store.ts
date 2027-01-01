import { randomBytes } from "node:crypto";
import { query, exec, ensureColumn, isMysqlConfigured, withTransaction } from "@/lib/mysql";
import type {
  QaAskOptions,
  QaQuestion,
  QaSubject,
} from "@/lib/qa";
import { fetchActiveCourseCategories, type CourseCategory } from "@/lib/course-categories-store";
import { autoQaSubjectIcon, isQaIconKey } from "@/lib/qa-icons";
import {
  CANONICAL_QA_SUBJECTS,
  GUIDELINE_SUBJECT_ID,
  isGuidelineSubjectName,
} from "@/lib/qa-subjects";

const SUBJECT_SEED_MIGRATION = "canonical-subjects-v1";

let ensureQaSeedReady = false;
let ensureQaColumnsReady = false;
let ensureQaIconColumnReady = false;
/**
 * MySQL-backed Q&A store. Questions live in qa_questions and every question
 * carries its full course context (category_id + course_id + subject_id).
 * Subjects shown in Q&A are managed in qa_subjects via the canonical seed
 * migration. Legacy/unwanted rows are deactivated, and Course Control
 * subject rows are intentionally not used as Q&A cards.
 */

const LEGACY_QA_SUBJECT_IDS = ["biology", "chemistry", "physics", "english", "gk"];

type SubjectRow = {
  subject_id: string;
  name: string;
  sort_order: number;
  is_active: number;
  icon: string | null;
};

type QuestionRow = {
  question_id: string;
  subject_id: string;
  category_id: string | null;
  course_id: string | null;
  image_url: string | null;
  category_name: string | null;
  course_name: string | null;
  subject_name: string | null;
  student_uid: string | null;
  student_name: string;
  text: string;
  answer_text: string | null;
  answered_by: string | null;
  answered_at: Date | string | null;
  status: string;
  created_at: Date | string;
};

function newQuestionId(): string {
  return `q-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`;
}

function parseTime(value: Date | string | null): number | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

async function ensureTables(): Promise<void> {
  await exec(
    `CREATE TABLE IF NOT EXISTS qa_subjects (
      subject_id VARCHAR(64) NOT NULL,
      name VARCHAR(191) NOT NULL,
      sort_order INT NOT NULL DEFAULT 0,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      icon VARCHAR(32) NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_qa_subjects_pk (subject_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  );
  await exec(
    `CREATE TABLE IF NOT EXISTS qa_questions (
      question_id VARCHAR(40) NOT NULL,
      subject_id VARCHAR(64) NOT NULL,
      category_id VARCHAR(191) NULL,
      course_id VARCHAR(191) NULL,
      image_url VARCHAR(1024) NULL,
      student_uid VARCHAR(128) NULL,
      student_name VARCHAR(191) NOT NULL DEFAULT 'Student',
      text TEXT NOT NULL,
      answer_text TEXT NULL,
      answered_by VARCHAR(191) NULL,
      answered_at DATETIME NULL,
      status VARCHAR(16) NOT NULL DEFAULT 'unanswered',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_qa_questions_pk (question_id),
      KEY idx_qa_questions_subject (subject_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  );
  await ensureQaColumns();
}

async function ensureSubjectIconColumn(): Promise<void> {
  if (ensureQaIconColumnReady) return;
  await ensureColumn("qa_subjects", "icon", "`icon` VARCHAR(32) NOT NULL DEFAULT ''");
  ensureQaIconColumnReady = true;
}

/** Add the context columns to pre-existing qa_questions tables. */
async function ensureQaColumns(): Promise<void> {
  if (ensureQaColumnsReady) return;
  await ensureSubjectIconColumn();
  const columns = [
    { name: "category_id", ddl: "ADD COLUMN category_id VARCHAR(191) NULL AFTER subject_id" },
    { name: "course_id", ddl: "ADD COLUMN course_id VARCHAR(191) NULL AFTER category_id" },
    { name: "image_url", ddl: "ADD COLUMN image_url VARCHAR(1024) NULL AFTER course_id" },
  ];
  for (const column of columns) {
    const rows = await query<{ found: number }[]>(
      `SELECT 1 AS found FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'qa_questions'
          AND COLUMN_NAME = ? LIMIT 1`,
      [column.name],
    );
    if (rows.length === 0) {
      await exec(`ALTER TABLE qa_questions ${column.ddl}`);
    }
  }
  // Legacy installs may have a FK qa_questions.subject_id → qa_subjects.
  // Questions now reference Course Control subjects, so drop that FK when it
  // exists (works on both MySQL and MariaDB).
  try {
    const fks = await query<{ CONSTRAINT_NAME: string }[]>(
      `SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'qa_questions'
          AND CONSTRAINT_TYPE = 'FOREIGN KEY'`,
    );
    for (const fk of fks) {
      await exec(
        `ALTER TABLE qa_questions DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\``,
      );
    }
  } catch {
    // Best-effort — insertions still work when no FK exists.
  }
  ensureQaColumnsReady = true;
}

/**
 * One-time migration: seed the four canonical Q&A subject cards and retire
 * legacy/unwanted cards (inactive rows stay in the DB so old questions are
 * not destroyed). A marker row guarantees deleted subjects never reappear.
 */
export async function ensureQaSeed(): Promise<void> {
  if (ensureQaSeedReady) return;
  await ensureTables();
  await exec(
    `CREATE TABLE IF NOT EXISTS qa_subject_migrations (
      id VARCHAR(64) NOT NULL PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  );
  const applied = await query<{ id: string }[]>(
    "SELECT id FROM qa_subject_migrations WHERE id = ? LIMIT 1",
    [SUBJECT_SEED_MIGRATION],
  );
  if (applied.length === 0) {
    for (const subject of CANONICAL_QA_SUBJECTS) {
      await exec(
        `INSERT INTO qa_subjects (subject_id, name, sort_order, is_active, icon)
         VALUES (?, ?, ?, 1, ?)
         ON DUPLICATE KEY UPDATE
           name = IF(name = '' OR name IS NULL, VALUES(name), name),
           sort_order = sort_order,
           is_active = 1,
           icon = IF(icon = '' OR icon IS NULL, VALUES(icon), icon)`,
        [subject.id, subject.name, subject.order, subject.icon],
      );
    }
    const legacyPlaceholders = LEGACY_QA_SUBJECT_IDS.map(() => "?").join(", ");
    await exec(
      `UPDATE qa_subjects SET is_active = 0
        WHERE subject_id IN (${legacyPlaceholders})`,
      LEGACY_QA_SUBJECT_IDS,
    );
    await exec(
      "INSERT IGNORE INTO qa_subject_migrations (id) VALUES (?)",
      [SUBJECT_SEED_MIGRATION],
    );
  }
  ensureQaSeedReady = true;
}

function mapSubject(row: SubjectRow): QaSubject {
  const icon = isQaIconKey(row.icon) ? row.icon : autoQaSubjectIcon(row.name);
  return {
    id: row.subject_id,
    name: row.name,
    order: Number(row.sort_order) || 0,
    icon,
  };
}

export async function fetchQaSubjects(
  activeOnly = true,
): Promise<QaSubject[]> {
  if (!isMysqlConfigured) return [];
  try {
    await ensureQaSeed();
    const rows = await query<SubjectRow[]>(
      `SELECT subject_id, name, sort_order, is_active, icon FROM qa_subjects
       ${activeOnly ? "WHERE is_active = 1" : ""}
       ORDER BY sort_order ASC, name ASC`,
    );
    return rows.map(mapSubject);
  } catch {
    return [];
  }
}

export async function saveQaSubject(
  id: string,
  name: string,
  sortOrder: number,
  icon?: string,
): Promise<void> {
  await ensureTables();
  const iconKey = isQaIconKey(icon) ? icon : autoQaSubjectIcon(name);
  await exec(
    `INSERT INTO qa_subjects (subject_id, name, sort_order, is_active, icon)
     VALUES (?, ?, ?, 1, ?)
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       sort_order = VALUES(sort_order),
       is_active = 1,
       icon = VALUES(icon)`,
    [id, name, sortOrder, iconKey],
  );
}

export async function setQaSubjectActive(
  id: string,
  isActive: boolean,
): Promise<void> {
  await ensureTables();
  await exec("UPDATE qa_subjects SET is_active = ? WHERE subject_id = ?", [
    isActive ? 1 : 0,
    id,
  ]);
}

export async function deleteQaSubject(id: string): Promise<boolean> {
  if (!isMysqlConfigured) return false;
  await ensureTables();
  const subjectId = id.trim();
  if (!subjectId) return false;
  return withTransaction(async (conn) => {
    const [questionRows] = await conn.query(
      "SELECT question_id FROM qa_questions WHERE subject_id = ?",
      [subjectId],
    );
    const questionIds = (questionRows as Array<{ question_id?: string }>)
      .map((row) => row.question_id)
      .filter((value): value is string => Boolean(value));
    if (questionIds.length > 0) {
      try {
        const placeholders = questionIds.map(() => "?").join(", ");
        await conn.query(
          `DELETE FROM student_favourites
            WHERE item_type = 'qa' AND item_id IN (${placeholders})`,
          questionIds,
        );
      } catch {
        // Favourites table may not exist on older installs — continue safely.
      }
    }
    const [questionResult] = await conn.query(
      "DELETE FROM qa_questions WHERE subject_id = ?",
      [subjectId],
    );
    const [subjectResult] = await conn.query(
      "DELETE FROM qa_subjects WHERE subject_id = ?",
      [subjectId],
    );
    const removedQuestions =
      (questionResult as unknown as { affectedRows?: number }).affectedRows ?? 0;
    const removedSubject =
      (subjectResult as unknown as { affectedRows?: number }).affectedRows ?? 0;
    return removedSubject > 0 || removedQuestions > 0;
  });
}

function formatQaDate(ms: number | null): string {
  if (ms === null) return "";
  return new Date(ms).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function mapQuestion(row: QuestionRow): QaQuestion {
  const status: QaQuestion["status"] =
    row.status === "answered" || row.answer_text !== null
      ? "answered"
      : "unanswered";
  const createdAtMs = parseTime(row.created_at);
  return {
    id: row.question_id,
    subjectId: row.subject_id,
    categoryId: row.category_id,
    courseId: row.course_id,
    categoryName: row.category_name,
    courseName: row.course_name,
    subjectName: row.subject_name,
    imageUrl: row.image_url,
    studentName: row.student_name,
    studentAvatar: "/avatars/student.svg",
    text: row.text,
    hasPicture: Boolean(row.image_url),
    createdAt: formatQaDate(createdAtMs),
    status,
    answer:
      status === "answered"
        ? {
            id: `${row.question_id}-answer`,
            teacherName: row.answered_by ?? "Teacher",
            content: row.answer_text ?? "",
            answeredAt: formatQaDate(parseTime(row.answered_at)),
          }
        : undefined,
  };
}

export async function fetchQaQuestions(options: {
  subjectId?: string;
  /** Backend-enforced tab filter on the existing `status` column. */
  status?: "unanswered" | "answered";
  limit?: number;
  offset?: number;
} = {}): Promise<QaQuestion[]> {
  if (!isMysqlConfigured) return [];
  try {
    await ensureTables();
    const params: unknown[] = [];
    const clauses: string[] = [];
    if (options.subjectId && options.subjectId.trim().length > 0) {
      clauses.push("q.subject_id = ?");
      params.push(options.subjectId.trim());
    }
    if (
      options.status === "unanswered" ||
      options.status === "answered"
    ) {
      clauses.push("q.status = ?");
      params.push(options.status);
    }
    const where =
      clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const limit = Math.min(Math.max(Math.floor(options.limit ?? 500), 1), 500);
    const offset = Math.max(Math.floor(options.offset ?? 0), 0);
    params.push(limit, offset);
    const rows = await query<QuestionRow[]>(
      `SELECT q.question_id, q.subject_id, q.category_id, q.course_id,
              q.image_url, q.student_uid, q.student_name, q.text,
              q.answer_text, q.answered_by, q.answered_at, q.status, q.created_at,
              cat.name AS category_name, c.name AS course_name,
              COALESCE(qs.name, cs.name) AS subject_name
         FROM qa_questions q
         LEFT JOIN course_categories cat ON cat.id = q.category_id
         LEFT JOIN catalog_courses c ON c.slug = q.course_id
         LEFT JOIN course_subjects cs ON cs.id = q.subject_id
         LEFT JOIN qa_subjects qs ON qs.subject_id = q.subject_id
         ${where} ORDER BY q.created_at DESC LIMIT ? OFFSET ?`,
      params,
    );
    return rows.map(mapQuestion);
  } catch {
    return [];
  }
}

export async function insertQaQuestion(input: {
  subjectId: string;
  categoryId?: string | null;
  courseId: string;
  studentUid: string;
  studentName: string;
  text: string;
  imageUrl?: string | null;
}): Promise<QaQuestion | null> {
  await ensureTables();
  const id = newQuestionId();
  try {
    await exec(
      `INSERT INTO qa_questions
        (question_id, subject_id, category_id, course_id, image_url,
         student_uid, student_name, text, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'unanswered')`,
      [
        id,
        input.subjectId,
        input.categoryId ?? null,
        input.courseId,
        input.imageUrl ?? null,
        input.studentUid,
        input.studentName,
        input.text,
      ],
    );
    const rows = await fetchQaQuestions({ subjectId: input.subjectId });
    return rows.find((question) => question.id === id) ?? null;
  } catch {
    return null;
  }
}

export const QA_MAX_QUESTIONS_PER_HOUR = 10;

/** Count of this student's questions in the last hour — per-user rate limit. */
export async function countRecentQaQuestions(studentUid: string): Promise<number> {
  await ensureTables();
  try {
    const rows = await query<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM qa_questions WHERE student_uid = ? AND created_at > DATE_SUB(NOW(), INTERVAL 1 HOUR)",
      [studentUid],
      { cache: false },
    );
    return Number(rows[0]?.total ?? 0);
  } catch {
    return 0;
  }
}

/** Duplicate/flood check: identical text from the same student in last 10 min. */
export async function hasDuplicateQaQuestion(
  studentUid: string,
  text: string,
): Promise<boolean> {
  await ensureTables();
  try {
    const rows = await query<{ found: number }[]>(
      "SELECT 1 AS found FROM qa_questions WHERE student_uid = ? AND text = ? AND created_at > DATE_SUB(NOW(), INTERVAL 10 MINUTE) LIMIT 1",
      [studentUid, text],
      { cache: false },
    );
    return rows.length > 0;
  } catch {
    return false;
  }
}

export async function answerQaQuestion(
  questionId: string,
  content: string,
  teacherName: string,
): Promise<boolean> {
  await ensureTables();
  const result = await exec(
    `UPDATE qa_questions
     SET answer_text = ?, answered_by = ?, answered_at = NOW(), status = 'answered'
     WHERE question_id = ?`,
    [content, teacherName, questionId],
  );
  return result.affectedRows > 0;
}

export async function deleteQaQuestion(questionId: string): Promise<boolean> {
  await ensureTables();
  const result = await exec(
    "DELETE FROM qa_questions WHERE question_id = ?",
    [questionId],
  );
  return result.affectedRows > 0;
}

// ── Course-context helpers (Course Control + enrollment driven) ──────────

/** Normalize a category label so "HSC Academic Courses" ≈ "HSC Academic". */
function normalizeLabel(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\bcourses\b/g, "")
    .trim();
}

/** Match a catalog course's category label to a Course Control category id. */
export function matchCategoryId(
  categories: CourseCategory[],
  label: string | null,
): string | null {
  if (!label) return null;
  const norm = normalizeLabel(label);
  if (!norm) return null;
  return (
    categories.find((cat) => normalizeLabel(cat.name) === norm)?.id ??
    categories.find((cat) => norm === normalizeLabel(cat.slug))?.id ??
    categories.find((cat) => norm.includes(normalizeLabel(cat.slug)))?.id ??
    categories.find((cat) => {
      const catNorm = normalizeLabel(cat.name);
      return catNorm.length > 0 && norm.includes(catNorm);
    })?.id ??
    null
  );
}

/**
 * Subjects for Q&A browse/admin cards. `qa_subjects` is the single managed
 * source, so deleting a card removes it everywhere (Course Control subjects
 * are never touched or mixed into Q&A cards).
 */
export async function fetchQaBrowseSubjects(): Promise<QaSubject[]> {
  if (!isMysqlConfigured) return [];
  try {
    await ensureQaSeed();
    const rows = await query<SubjectRow[]>(
      `SELECT subject_id, name, sort_order, is_active, icon
         FROM qa_subjects
        WHERE is_active = 1
        ORDER BY sort_order ASC, name ASC`,
    );
    return rows.map(mapSubject);
  } catch {
    return CANONICAL_QA_SUBJECTS.map((subject) => ({ ...subject }));
  }
}

type AskOptionCourseRow = { slug: string; name: string; category: string | null };
type AskOptionSubjectRow = { course_slug: string; id: string; name: string };

/**
 * Everything the student Ask form needs, derived ONLY from real data:
 * active Course Control categories, the student's ACTIVE enrollments and
 * the subjects assigned to those enrolled courses.
 */
export async function fetchQaAskOptions(uid: string): Promise<QaAskOptions> {
  const empty: QaAskOptions = { categories: [], courses: [], subjects: [] };
  if (!isMysqlConfigured) return empty;
  try {
    await ensureTables();
    const categories = await fetchActiveCourseCategories();

    let courses: QaAskOptions["courses"] = [];
    try {
      const courseRows = await query<AskOptionCourseRow[]>(
        `SELECT c.slug, c.name, c.category
           FROM enrollments e
           JOIN catalog_courses c ON c.slug = e.course_id
          WHERE e.student_uid = ? AND e.enrollment_status = 'active'
            AND COALESCE(c.qa_access, 1) = 1
          ORDER BY c.name ASC`,
        [uid],
      );
      courses = courseRows.map((row) => ({
        id: row.slug,
        name: row.name || row.slug,
        categoryId: matchCategoryId(categories, row.category),
      }));
    } catch {
      courses = [];
    }

    let subjects: QaAskOptions["subjects"] = [];
    const slugs = courses.map((course) => course.id);
    if (slugs.length > 0) {
      try {
        const subjectRows = await query<AskOptionSubjectRow[]>(
          `SELECT a.course_slug, s.id, s.name
             FROM course_subject_assignments a
             JOIN course_subjects s ON s.id = a.subject_id AND s.is_active = 1
            WHERE a.course_slug IN (${slugs.map(() => "?").join(",")})
            ORDER BY a.course_slug ASC, s.sort_order ASC, s.name ASC`,
          slugs,
        );
        subjects = subjectRows
          .filter(
            (row) =>
              row.id !== GUIDELINE_SUBJECT_ID &&
              !isGuidelineSubjectName(row.name),
          )
          .map((row) => ({
            id: row.id,
            name: row.name,
            courseId: row.course_slug,
          }));
      } catch {
        subjects = [];
      }
      // Guideline is a global Q&A subject available for every Q&A-enabled
      // enrolled course, so it is always offered alongside course subjects.
      const guideline = (await fetchQaBrowseSubjects()).find(
        (subject) => subject.id === GUIDELINE_SUBJECT_ID,
      );
      if (guideline) {
        for (const slug of slugs) {
          subjects.push({
            id: guideline.id,
            name: guideline.name,
            courseId: slug,
          });
        }
      }
    }

    const eligibleCategoryIds = new Set(
      courses.map((course) => course.categoryId).filter(Boolean),
    );
    const availableCategories = categories.filter((cat) =>
      eligibleCategoryIds.has(cat.id),
    );

    return {
      categories: (availableCategories.length > 0
        ? availableCategories
        : categories
      ).map((category) => ({
        id: category.id,
        name: category.name,
      })),
      courses,
      subjects,
    };
  } catch {
    return empty;
  }
}

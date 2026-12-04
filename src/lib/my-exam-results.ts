import { query } from "@/lib/mysql";
import { ensureExamTables } from "@/lib/exams-admin";
import { isExamResultLocked } from "@/lib/exam-result-policy";

// Student Exam Results — real data from the existing `exam_results` table.
// Grouping: an exam belongs to a course through
// exams.chapter_id → course_chapters → course_subject_assignments → course.
// Exams without that chain (public exams) land in a "General" group.
// Ranking = `merit_position`, already computed by the existing exam ranking
// rules (score desc → faster time → earlier submission).

export type StudentExamResultRow = {
  examId: string;
  examName: string;
  totalMarks: number;
  obtainedMarks: number;
  highestMark: number | null;
  meritPosition: number | null;
  timeTakenSeconds: number | null;
  submittedAt: string;
  resultLocked?: boolean;
  resultAvailableAt?: string | null;
};

export type StudentExamResultGroup = {
  /** null slug = exams not attached to any course (public/general). */
  courseSlug: string | null;
  courseName: string;
  totalMarks: number;
  obtainedMarks: number;
  results: StudentExamResultRow[];
};

type ResultRow = {
  exam_id: string;
  title: string;
  score: string | number;
  total_marks: string | number;
  merit_position: number | null;
  time_taken_seconds: number | null;
  submitted_at: Date | string;
  course_slug: string | null;
  course_name: string | null;
  result_release_policy?: string | null;
  ends_at?: Date | string | null;
  exam_status?: string | null;
};

function num(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toIso(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

/** All exam attempts of one student, grouped course-wise. */
export async function getStudentExamResultGroups(
  uid: string,
): Promise<StudentExamResultGroup[]> {
  try {
    await ensureExamTables().catch(() => {});
    const rows = await query<ResultRow[]>(
      `SELECT r.exam_id, ex.title, r.score, r.total_marks, r.merit_position,
              r.time_taken_seconds, r.submitted_at,
              ex.result_release_policy, ex.ends_at, ex.status AS exam_status,
              cc.slug AS course_slug, cc.name AS course_name
         FROM exam_results r
         JOIN exams ex ON ex.id = r.exam_id
         LEFT JOIN course_chapters ch ON ch.id = ex.chapter_id
         LEFT JOIN course_subject_assignments a ON a.subject_id = ch.subject_id
         LEFT JOIN catalog_courses cc ON cc.slug = a.course_slug
        WHERE r.student_uid = ?
        ORDER BY r.submitted_at DESC`,
      [uid],
    );
    if (rows.length === 0) return [];

    // Best score per exam across ALL students — for the Highest Mark column.
    const examIds = [...new Set(rows.map((row) => row.exam_id))];
    const bestRows = await query<{ exam_id: string; best: string | number }[]>(
      `SELECT exam_id, MAX(score) AS best FROM exam_results
        WHERE exam_id IN (${examIds.map(() => "?").join(",")})
        GROUP BY exam_id`,
      examIds,
    );
    const bestByExam = new Map(
      bestRows.map((row) => [row.exam_id, num(row.best)]),
    );

    const groups = new Map<string, StudentExamResultGroup>();
    for (const row of rows) {
      const key = row.course_slug ?? "__general";
      let group = groups.get(key);
      if (!group) {
        group = {
          courseSlug: row.course_slug,
          courseName: row.course_name ?? "Other Exams",
          totalMarks: 0,
          obtainedMarks: 0,
          results: [],
        };
        groups.set(key, group);
      }
      const lock = isExamResultLocked({
        resultReleasePolicy: row.result_release_policy,
        endsAt: row.ends_at,
        status: row.exam_status,
      });
      const obtained = num(row.score);
      if (lock.locked) {
        group.results.push({
          examId: row.exam_id,
          examName: row.title,
          totalMarks: num(row.total_marks),
          obtainedMarks: 0,
          highestMark: null,
          meritPosition: null,
          timeTakenSeconds: null,
          submittedAt: toIso(row.submitted_at),
          resultLocked: true,
          resultAvailableAt: lock.availableAt,
        });
      } else {
        group.results.push({
          examId: row.exam_id,
          examName: row.title,
          totalMarks: num(row.total_marks),
          obtainedMarks: obtained,
          highestMark: bestByExam.get(row.exam_id) ?? null,
          meritPosition:
            row.merit_position === null || row.merit_position === undefined
              ? null
              : Number(row.merit_position),
          timeTakenSeconds:
            row.time_taken_seconds === null || row.time_taken_seconds === undefined
              ? null
              : Number(row.time_taken_seconds),
          submittedAt: toIso(row.submitted_at),
        });
        group.totalMarks += num(row.total_marks);
        group.obtainedMarks += obtained;
      }
    }

    return [...groups.values()];
  } catch {
    return [];
  }
}

// ── Result cards by exam kind (Public vs Course) ───────────────────────────

export type ResultCardKind = "public" | "course";

export type StudentResultCardData = {
  resultId: number;
  examId: string;
  examName: string;
  kind: ResultCardKind;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  score: number;
  totalMarks: number;
  correctMarks: number;
  negativeDeduction: number;
  timerPenalty: number;
  secondTimer: boolean;
  meritPosition: number | null;
  highestMark: number | null;
  submittedAt: string;
  resultLocked?: boolean;
  resultAvailableAt?: string | null;
};

type CardRow = {
  result_id: number;
  exam_id: string;
  title: string;
  kind: string;
  score: string | number;
  total_marks: string | number;
  merit_position: number | null;
  negative_deduction: string | number | null;
  timer_penalty: string | number | null;
  is_second_timer: number | null;
  details: string | null;
  submitted_at: Date | string;
  result_release_policy?: string | null;
  ends_at?: Date | string | null;
  exam_status?: string | null;
};

/**
 * One simplified result card per attempt of one student, filtered by the
 * existing exam kind from the database: "public" → kind IN
 * ('public','practice'), "course" → kind = 'enrolled'. Never mixes the two.
 * Correct/Wrong/Unanswered + Correct Marks come from the stored
 * per-question breakdown written at submit time; deductions, timer penalty,
 * merit and highest mark come from the existing result records.
 */
export async function getStudentResultCards(
  uid: string,
  kind: ResultCardKind,
): Promise<StudentResultCardData[]> {
  try {
    // Legacy rows predate the kind column (default 'public') — NULL counts
    // as public so older attempts never vanish from either page.
    const kindFilter =
      kind === "course"
        ? `AND ex.kind = 'enrolled'`
        : `AND (ex.kind IS NULL OR ex.kind <> 'enrolled')`;
    await ensureExamTables().catch(() => {});
    const rows = await query<CardRow[]>(
      `SELECT r.id AS result_id, r.exam_id, ex.title, ex.kind,
              r.score, r.total_marks, r.merit_position,
              r.negative_deduction, r.timer_penalty, r.is_second_timer,
              r.details, r.submitted_at,
              ex.result_release_policy, ex.ends_at, ex.status AS exam_status
         FROM exam_results r
         JOIN exams ex ON ex.id = r.exam_id
        WHERE r.student_uid = ? ${kindFilter}
        ORDER BY r.submitted_at DESC`,
      [uid],
    );
    if (rows.length === 0) return [];

    // Best score per exam across ALL students — for the Highest Mark row.
    const examIds = [...new Set(rows.map((row) => row.exam_id))];
    const bestRows = await query<{ exam_id: string; best: string | number }[]>(
      `SELECT exam_id, MAX(score) AS best FROM exam_results
        WHERE exam_id IN (${examIds.map(() => "?").join(",")})
        GROUP BY exam_id`,
      examIds,
    );
    const bestByExam = new Map(
      bestRows.map((row) => [row.exam_id, num(row.best)]),
    );


    type DetailEntry = {
      questionId?: number;
      chosenIndex?: number | null;
      correctIndex?: number;
      obtained?: number | null;
    };

    return rows.map((row) => {
      const lock = isExamResultLocked({
        resultReleasePolicy: row.result_release_policy,
        endsAt: row.ends_at,
        status: row.exam_status,
      });
      if (lock.locked) {
        return {
          resultId: Number(row.result_id),
          examId: row.exam_id,
          examName: row.title,
          kind,
          correctCount: 0,
          wrongCount: 0,
          unansweredCount: 0,
          score: 0,
          totalMarks: num(row.total_marks),
          correctMarks: 0,
          negativeDeduction: 0,
          timerPenalty: 0,
          secondTimer: false,
          meritPosition: null,
          highestMark: null,
          submittedAt: toIso(row.submitted_at),
          resultLocked: true,
          resultAvailableAt: lock.availableAt,
        };
      }
      let rawDetails: unknown = null;
      try {
        rawDetails = row.details ? JSON.parse(row.details) : null;
      } catch {
        rawDetails = null;
      }
      const details = Array.isArray(rawDetails)
        ? (rawDetails as DetailEntry[])
        : [];

      let correct = 0;
      let wrong = 0;
      let unanswered = 0;
      let correctMarks = 0;
      for (const entry of details) {

        if (typeof entry.chosenIndex !== "number") {
          unanswered += 1;
        } else if (entry.chosenIndex === entry.correctIndex) {
          correct += 1;
          correctMarks += Number(entry.obtained ?? 0) || 0;
        } else {
          wrong += 1;
        }
      }

      return {
        resultId: Number(row.result_id),
        examId: row.exam_id,
        examName: row.title,
        kind,
        correctCount: correct,
        wrongCount: wrong,
        unansweredCount: unanswered,
        score: num(row.score),
        totalMarks: num(row.total_marks),
        correctMarks: Math.round(correctMarks * 100) / 100,
        negativeDeduction: num(row.negative_deduction),
        timerPenalty: num(row.timer_penalty),
        secondTimer: (row.is_second_timer ?? 0) === 1,
        meritPosition:
          row.merit_position === null || row.merit_position === undefined
            ? null
            : Number(row.merit_position),
        highestMark: bestByExam.get(row.exam_id) ?? null,
        submittedAt: toIso(row.submitted_at),
      };
    });
  } catch {
    return [];
  }
}

// ── Single exam result detail ─────────────────────────────────────────────

export type StudentExamResultDetail = {
  examId: string;
  examName: string;
  courseName: string | null;
  totalMarks: number;
  obtainedMarks: number;
  highestMark: number | null;
  meritPosition: number | null;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  totalQuestions: number;
  timeTakenSeconds: number | null;
  /** Negative marks per wrong answer (0 = none, per existing exam rules). */
  negativePerWrong: number;
  finalScore: number;
  submittedAt: string;
  /** Question-wise answer sheet (student's locked language version). */
  questions: StudentAnswerSheetQuestion[];
  resultLocked?: boolean;
  resultAvailableAt?: string | null;
};

export type StudentAnswerSheetQuestion = {
  questionId: number;
  question: string;
  options: string[];
  marks: number;
  /** Index the student selected — null when left unanswered. */
  chosenIndex: number | null;
  /** NULL = unknown answer (rendered as "—", never as A). */
  correctIndex: number | null;
  obtained: number;
  explanation: string | null;
  questionImage?: string | null;
};

type DetailRow = {
  exam_id: string;
  title: string;
  course_type: string;
  rule_template: string | null;
  negative_enabled: number | boolean | null;
  negative_per_wrong: string | number | null;
  score: string | number;
  total_marks: string | number;
  merit_position: number | null;
  time_taken_seconds: number | null;
  details: string | null;
  submitted_at: Date | string;
  course_name: string | null;
  result_release_policy?: string | null;
  ends_at?: Date | string | null;
  exam_status?: string | null;
};

/**
 * One exam's full result for THIS student only. Returns null when the
 * student has no result for the exam — result ownership is enforced by the
 * student_uid filter, so another student's result can never be read.
 */
export async function getStudentExamResultDetail(
  uid: string,
  examId: string,
): Promise<StudentExamResultDetail | null> {
  try {
    if (!examId || examId.length > 64) return null;
    await ensureExamTables().catch(() => {});
    const rows = await query<DetailRow[]>(
      `SELECT r.exam_id, ex.title, ex.course_type, ex.rule_template, ex.negative_enabled, ex.negative_per_wrong,
              ex.result_release_policy, ex.ends_at, ex.status AS exam_status,
              r.score, r.total_marks,
              r.merit_position, r.time_taken_seconds, r.details, r.submitted_at,
              cc.name AS course_name
         FROM exam_results r
         JOIN exams ex ON ex.id = r.exam_id
         LEFT JOIN course_chapters ch ON ch.id = ex.chapter_id
         LEFT JOIN course_subject_assignments a ON a.subject_id = ch.subject_id
         LEFT JOIN catalog_courses cc ON cc.slug = a.course_slug
        WHERE r.student_uid = ? AND r.exam_id = ?
        ORDER BY r.id DESC LIMIT 1`,
      [uid, examId],
    );
    const row = rows[0];
    if (!row) return null;

    const lock = isExamResultLocked({
      resultReleasePolicy: row.result_release_policy,
      endsAt: row.ends_at,
      status: row.exam_status,
    });
    if (lock.locked) {
      return {
        examId: row.exam_id,
        examName: row.title,
        courseName: row.course_name ?? null,
        totalMarks: num(row.total_marks),
        obtainedMarks: 0,
        highestMark: null,
        meritPosition: null,
        correctCount: 0,
        wrongCount: 0,
        unansweredCount: 0,
        totalQuestions: 0,
        timeTakenSeconds: null,
        negativePerWrong: 0,
        finalScore: 0,
        submittedAt: toIso(row.submitted_at),
        questions: [],
        resultLocked: true,
        resultAvailableAt: lock.availableAt,
      };
    }

    // Highest mark across all participants of this exam.
    const bestRows = await query<{ best: string | number | null }[]>(
      `SELECT MAX(score) AS best FROM exam_results WHERE exam_id = ?`,
      [examId],
    );
    const highest =
      bestRows[0]?.best === null || bestRows[0]?.best === undefined
        ? null
        : num(bestRows[0].best);

    // Correct / wrong / unanswered from the stored per-question breakdown
    // ({questionId, chosenIndex, correctIndex, ...} written at submit time).
    let rawDetails: unknown = null;
    try {
      rawDetails = row.details ? JSON.parse(row.details) : null;
    } catch {
      rawDetails = null;
    }
    type DetailEntry = {
      questionId?: number;
      chosenIndex?: number | null;
      correctIndex?: number;
    };
    const details = Array.isArray(rawDetails)
      ? (rawDetails as DetailEntry[])
      : [];

    let correct = 0;
    let wrong = 0;
    let unanswered = 0;

    if (details.length > 0) {

      for (const entry of details) {

        if (typeof entry.chosenIndex !== "number") unanswered += 1;
        else if (entry.chosenIndex === entry.correctIndex) correct += 1;
        else wrong += 1;
      }
    }

    // Per-exam rule template controls negative marking (Spec §17).
    let negativePerWrong = 0;
    if (row.rule_template) {
      negativePerWrong = row.rule_template === "medical" || row.rule_template === "university" ? 0.25 : 0;
    } else if (row.negative_enabled !== null && row.negative_enabled !== undefined) {
      const enabled = Boolean(row.negative_enabled);
      const perWrong = Number(row.negative_per_wrong ?? 0.25);
      negativePerWrong = enabled ? (Number.isFinite(perWrong) && perWrong > 0 ? perWrong : 0.25) : 0;
    } else {
      negativePerWrong = row.course_type === "Admission" ? 0.25 : 0;
    }

    return {
      examId: row.exam_id,
      examName: row.title,
      courseName: row.course_name ?? null,
      totalMarks: num(row.total_marks),
      obtainedMarks: num(row.score),
      highestMark: highest,
      meritPosition:
        row.merit_position === null || row.merit_position === undefined
          ? null
          : Number(row.merit_position),
      correctCount: correct,
      wrongCount: wrong,
      unansweredCount: unanswered,
      totalQuestions: correct + wrong + unanswered,
      timeTakenSeconds:
        row.time_taken_seconds === null || row.time_taken_seconds === undefined
          ? null
          : Number(row.time_taken_seconds),
      negativePerWrong,
      finalScore: num(row.score),
      submittedAt: toIso(row.submitted_at),
      // Question-wise sheet reuses the canonical script builder
      // (locked language version + variant content, same as /exam result).
      questions: await getOwnAnswerSheet(uid, examId),
    };
  } catch {
    return null;
  }
}

/**
 * This student's question-wise answer sheet for one exam — best-effort.
 * Reuses the canonical `getExamResultScript` builder so the dashboard shows
 * the exact locked language version/set the student took. Never throws:
 * an empty sheet keeps the summary usable when content is unavailable.
 */
async function getOwnAnswerSheet(
  uid: string,
  examId: string,
): Promise<StudentAnswerSheetQuestion[]> {
  try {
    const { getExamResultScript } = await import("@/lib/exam-taking");
    const script = await getExamResultScript(examId, uid);
    if (!script || !Array.isArray(script.questions)) return [];
    return script.questions.map((q) => ({
      questionId: q.questionId,
      question: q.question,
      options: Array.isArray(q.options) ? q.options.map(String) : [],
      marks: Number(q.marks) || 1,
      chosenIndex: q.chosenIndex,
      correctIndex: q.correctIndex,
      obtained: Number(q.obtained) || 0,
      explanation: q.explanation ?? null,
      questionImage: q.questionImage ?? null,
    }));
  } catch {
    return [];
  }
}

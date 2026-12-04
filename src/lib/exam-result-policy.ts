/**
 * Admin-controlled Result Release Policy for exams.
 *
 * - "immediate" (default): students can view their result & answer sheet
 *   immediately after submitting (normal/daily/practice exams).
 * - "after_exam_end": students cannot view score, merit, counts, or answer
 *   sheet until the exam's End Time (`ends_at`) has passed or an admin
 *   explicitly closes the exam (`status === "closed"`). Designed for
 *   mega/paid/gift exams where early answer leaks must be prevented.
 */

export const RESULT_RELEASE_POLICIES = ["immediate", "after_exam_end"] as const;

export type ResultReleasePolicy = (typeof RESULT_RELEASE_POLICIES)[number];

export function normalizeResultReleasePolicy(value: unknown): ResultReleasePolicy {
  return value === "after_exam_end" ? "after_exam_end" : "immediate";
}

export type ResultPolicyExamInput = {
  resultReleasePolicy?: string | null;
  endsAt?: Date | string | null;
  status?: string | null;
};

export type ExamResultLockState = {
  locked: boolean;
  availableAt: string | null;
};

function toIsoOrNull(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/**
 * Determine whether a student's result for this exam is currently locked.
 *
 * Rules:
 * 1. If policy is not "after_exam_end" -> unlocked.
 * 2. If admin closed the exam (`status === "closed"`) -> unlocked early.
 * 3. If `endsAt` is set and `now >= endsAt` -> unlocked automatically.
 * 4. Otherwise (still before `endsAt`, or `endsAt` missing) -> locked (fail-closed).
 */
export function isExamResultLocked(
  exam: ResultPolicyExamInput | null | undefined,
  now: Date = new Date(),
): ExamResultLockState {
  if (!exam) return { locked: false, availableAt: null };
  const policy = normalizeResultReleasePolicy(exam.resultReleasePolicy);
  if (policy !== "after_exam_end") {
    return { locked: false, availableAt: null };
  }

  const availableAt = toIsoOrNull(exam.endsAt);

  if (exam.status === "closed") {
    return { locked: false, availableAt };
  }

  if (availableAt) {
    const endMs = new Date(availableAt).getTime();
    if (now.getTime() >= endMs) {
      return { locked: false, availableAt };
    }
  }

  return { locked: true, availableAt };
}

/**
 * Redact all grading/score/merit fields from a SubmissionOutcome-like payload
 * when the exam's result is locked for students, so no marks or answer counts
 * leak over the network before the exam ends.
 */
export function redactLockedSubmissionOutcome<
  T extends {
    score: number;
    totalMarks: number;
    correctCount: number;
    wrongCount: number;
    skippedCount: number;
    negativeMarks?: number;
    negativeDeduction?: number;
    timerPenalty?: number;
    secondTimer?: boolean;
    rawMarks?: number;
    meritPosition?: number | null;
    timeTakenSeconds?: number | null;
    highestMark?: number | null;
    examName?: string;
    questionVersion?: unknown;
    autoSubmitted?: boolean;
    resultLocked?: boolean;
    resultAvailableAt?: string | null;
  },
>(outcome: T, exam: ResultPolicyExamInput | null | undefined, now: Date = new Date()): T & { resultLocked?: boolean; resultAvailableAt?: string | null } {
  const lock = isExamResultLocked(exam, now);
  if (!lock.locked) return outcome;
  return {
    ...outcome,
    score: 0,
    correctCount: 0,
    wrongCount: 0,
    skippedCount: 0,
    negativeMarks: 0,
    negativeDeduction: 0,
    timerPenalty: 0,
    rawMarks: 0,
    meritPosition: null,
    highestMark: null,
    resultLocked: true,
    resultAvailableAt: lock.availableAt,
  };
}

/** Format an ISO timestamp in Dhaka time for student-facing lock notices. */
export function formatResultAvailableAt(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dhaka",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

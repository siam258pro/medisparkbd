import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isExamResultLocked,
  normalizeResultReleasePolicy,
  redactLockedSubmissionOutcome,
} from "../src/lib/exam-result-policy.ts";

describe("exam-result-policy", () => {
  it("defaults unknown/empty policies to immediate", () => {
    assert.equal(normalizeResultReleasePolicy(undefined), "immediate");
    assert.equal(normalizeResultReleasePolicy(null), "immediate");
    assert.equal(normalizeResultReleasePolicy("unknown"), "immediate");
    assert.equal(normalizeResultReleasePolicy("after_exam_end"), "after_exam_end");
  });

  it("never locks exams with immediate policy", () => {
    const now = new Date("2026-12-04T10:00:00Z");
    const state = isExamResultLocked(
      {
        resultReleasePolicy: "immediate",
        endsAt: "2026-12-04T12:00:00Z",
        status: "published",
      },
      now,
    );
    assert.equal(state.locked, false);
    assert.equal(state.availableAt, null);
  });

  it("locks after_exam_end exams while now < endsAt", () => {
    const now = new Date("2026-12-04T10:00:00Z");
    const state = isExamResultLocked(
      {
        resultReleasePolicy: "after_exam_end",
        endsAt: "2026-12-04T12:00:00Z",
        status: "published",
      },
      now,
    );
    assert.equal(state.locked, true);
    assert.equal(state.availableAt, "2026-12-04T12:00:00.000Z");
  });

  it("unlocks automatically at and after endsAt", () => {
    const atEnd = new Date("2026-12-04T12:00:00Z");
    const afterEnd = new Date("2026-12-04T12:00:01Z");
    const exam = {
      resultReleasePolicy: "after_exam_end",
      endsAt: "2026-12-04T12:00:00Z",
      status: "published",
    };
    assert.equal(isExamResultLocked(exam, atEnd).locked, false);
    assert.equal(isExamResultLocked(exam, afterEnd).locked, false);
  });

  it("unlocks early when admin closes the exam", () => {
    const now = new Date("2026-12-04T10:00:00Z");
    const state = isExamResultLocked(
      {
        resultReleasePolicy: "after_exam_end",
        endsAt: "2026-12-04T12:00:00Z",
        status: "closed",
      },
      now,
    );
    assert.equal(state.locked, false);
  });

  it("fails closed if after_exam_end has missing endsAt and is still published", () => {
    const now = new Date("2026-12-04T10:00:00Z");
    const state = isExamResultLocked(
      {
        resultReleasePolicy: "after_exam_end",
        endsAt: null,
        status: "published",
      },
      now,
    );
    assert.equal(state.locked, true);
    assert.equal(state.availableAt, null);
  });

  it("redacts all grading fields when locked and preserves them when unlocked", () => {
    const sample = {
      score: 42.5,
      totalMarks: 50,
      correctCount: 44,
      wrongCount: 6,
      skippedCount: 0,
      negativeMarks: 0.25,
      negativeDeduction: 1.5,
      timerPenalty: 3,
      rawMarks: 44,
      meritPosition: 2,
      highestMark: 48,
      examName: "Mega Biology Gift Exam",
    };
    const locked = redactLockedSubmissionOutcome(
      sample,
      {
        resultReleasePolicy: "after_exam_end",
        endsAt: "2026-12-04T12:00:00Z",
        status: "published",
      },
      new Date("2026-12-04T10:00:00Z"),
    );
    assert.equal(locked.resultLocked, true);
    assert.equal(locked.resultAvailableAt, "2026-12-04T12:00:00.000Z");
    assert.equal(locked.score, 0);
    assert.equal(locked.correctCount, 0);
    assert.equal(locked.wrongCount, 0);
    assert.equal(locked.meritPosition, null);
    assert.equal(locked.highestMark, null);
    assert.equal(locked.examName, "Mega Biology Gift Exam");

    const unlocked = redactLockedSubmissionOutcome(
      sample,
      {
        resultReleasePolicy: "after_exam_end",
        endsAt: "2026-12-04T12:00:00Z",
        status: "published",
      },
      new Date("2026-12-04T12:05:00Z"),
    );
    assert.equal(unlocked.resultLocked, undefined);
    assert.equal(unlocked.score, 42.5);
    assert.equal(unlocked.meritPosition, 2);
  });
});

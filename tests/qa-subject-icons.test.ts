import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  autoQaSubjectIcon,
  isQaIconKey,
  QA_ICON_KEYS,
} from "../src/lib/qa-icons.ts";

describe("Q&A subject icons", () => {
  it("assigns the four required icons by subject name", () => {
    assert.equal(autoQaSubjectIcon("Anatomy"), "bone");
    assert.equal(autoQaSubjectIcon("Physiology"), "heart-pulse");
    assert.equal(autoQaSubjectIcon("Biochemistry"), "atom");
    assert.equal(autoQaSubjectIcon("Guideline"), "book-open");
  });

  it("handles case-insensitive and descriptive subject names", () => {
    assert.equal(autoQaSubjectIcon("HUMAN ANATOMY & SKELETAL SYSTEM"), "bone");
    assert.equal(autoQaSubjectIcon("Cardiovascular Physiology"), "heart-pulse");
    assert.equal(autoQaSubjectIcon("Molecular Biochemistry"), "atom");
    assert.equal(autoQaSubjectIcon("Student Guideline"), "book-open");
  });

  it("falls back to a medical icon instead of name initials", () => {
    assert.equal(autoQaSubjectIcon("Unknown Subject"), "stethoscope");
    assert.equal(isQaIconKey("bone"), true);
    assert.equal(isQaIconKey("not-an-icon"), false);
    for (const key of QA_ICON_KEYS) assert.equal(isQaIconKey(key), true);
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CANONICAL_QA_SUBJECTS } from "../src/lib/qa-subjects.ts";

describe("Canonical Q&A subject cards", () => {
  it("contains exactly the four required cards in order", () => {
    assert.deepEqual(
      CANONICAL_QA_SUBJECTS.map((subject) => subject.name),
      ["Anatomy", "Physiology", "Biochemistry", "Guideline"],
    );
  });

  it("assigns the required Lucide icon keys", () => {
    assert.deepEqual(
      CANONICAL_QA_SUBJECTS.map((subject) => subject.icon),
      ["bone", "heart-pulse", "atom", "book-open"],
    );
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeManualRankings,
  filterManualRankings,
  formatOrdinalRank,
  mergeAndRankExamResults,
  type ManualRankingEntryRaw,
} from "../src/lib/manual-ranking-pure.ts";

function makeEntry(
  id: number,
  studentName: string,
  obtainedMarks: number,
  overrides: Partial<ManualRankingEntryRaw> = {},
): ManualRankingEntryRaw {
  return {
    id,
    examId: "mega-exam-1",
    studentName,
    institution: "Dhaka College",
    rollNumber: `MS-${id}`,
    totalMarks: 100,
    obtainedMarks,
    manualRank: null,
    additionalInfo: null,
    createdAt: "2026-12-04T10:00:00Z",
    updatedAt: "2026-12-04T10:00:00Z",
    ...overrides,
  };
}

describe("manual-ranking-pure", () => {
  it("computes standard competition tie ranking (1, 2, 2, 4)", () => {
    const entries = [
      makeEntry(1, "Rafiq", 88),
      makeEntry(2, "Amina", 95),
      makeEntry(3, "Karim", 88.0),
      makeEntry(4, "Nadia", 82.5),
    ];
    const ranked = computeManualRankings(entries, "rank");
    assert.deepEqual(
      ranked.map((e) => ({ name: e.studentName, rank: e.rank, autoRank: e.autoRank, tied: e.isTied })),
      [
        { name: "Amina", rank: 1, autoRank: 1, tied: false },
        { name: "Karim", rank: 2, autoRank: 2, tied: true },
        { name: "Rafiq", rank: 2, autoRank: 2, tied: true },
        { name: "Nadia", rank: 4, autoRank: 4, tied: false },
      ],
    );
  });

  it("handles 3-way tie at 1st place (1, 1, 1, 4)", () => {
    const entries = [
      makeEntry(1, "C", 90.25),
      makeEntry(2, "A", 90.25),
      makeEntry(3, "B", 90.25),
      makeEntry(4, "D", 80),
    ];
    const ranked = computeManualRankings(entries, "rank");
    assert.deepEqual(ranked.map((e) => e.rank), [1, 1, 1, 4]);
    assert.deepEqual(ranked.map((e) => e.isTied), [true, true, true, false]);
  });

  it("supports optional manualRank override while preserving autoRank", () => {
    const entries = [
      makeEntry(1, "Sadia", 95),
      makeEntry(2, "Tariq", 85, { manualRank: 1 }),
      makeEntry(3, "Hasib", 80),
    ];
    const ranked = computeManualRankings(entries, "rank");
    const tariq = ranked.find((e) => e.studentName === "Tariq")!;
    assert.equal(tariq.rank, 1);
    assert.equal(tariq.autoRank, 2);
    assert.equal(tariq.isTied, true);
  });

  it("sorts by marks_asc, marks_desc, and name_asc", () => {
    const entries = [
      makeEntry(1, "Zara", 70),
      makeEntry(2, "Ayon", 95),
      makeEntry(3, "Mehedi", 85),
    ];
    assert.deepEqual(computeManualRankings(entries, "marks_asc").map((e) => e.studentName), ["Zara", "Mehedi", "Ayon"]);
    assert.deepEqual(computeManualRankings(entries, "marks_desc").map((e) => e.studentName), ["Ayon", "Mehedi", "Zara"]);
    assert.deepEqual(computeManualRankings(entries, "name_asc").map((e) => e.studentName), ["Ayon", "Mehedi", "Zara"]);
  });

  it("filters by student name, institution, roll, additional info, and rank", () => {
    const ranked = computeManualRankings([
      makeEntry(1, "Tanvir Hasan", 92, { institution: "Notre Dame College", rollNumber: "NDC-101", additionalInfo: "Gift Winner" }),
      makeEntry(2, "Farhana Akter", 89, { institution: "Viqarunnisa Noon", rollNumber: "VNC-202" }),
    ]);
    assert.equal(filterManualRankings(ranked, "notre dame").length, 1);
    assert.equal(filterManualRankings(ranked, "VNC-202")[0]?.studentName, "Farhana Akter");
    assert.equal(filterManualRankings(ranked, "gift winner")[0]?.studentName, "Tanvir Hasan");
    assert.equal(filterManualRankings(ranked, "2")[0]?.studentName, "Farhana Akter");
  });

  it("formats ordinal ranks accurately", () => {
    assert.equal(formatOrdinalRank(1), "1st");
    assert.equal(formatOrdinalRank(2), "2nd");
    assert.equal(formatOrdinalRank(3), "3rd");
    assert.equal(formatOrdinalRank(4), "4th");
    assert.equal(formatOrdinalRank(11), "11th");
    assert.equal(formatOrdinalRank(12), "12th");
    assert.equal(formatOrdinalRank(13), "13th");
    assert.equal(formatOrdinalRank(21), "21st");
  });

  it("merges manual entries into automatic results and shifts lower ranks down", () => {
    const autoRows = [
      { id: "a1", obtained: 91.25, timeTakenSeconds: 1311, submittedAt: "2026-12-04T10:00:00Z", rank: 1 },
      { id: "a2", obtained: 89.5, timeTakenSeconds: 1337, submittedAt: "2026-12-04T10:05:00Z", rank: 2 },
    ];
    const manualRows = [
      { id: "m1", obtained: 95, timeTakenSeconds: null, submittedAt: "2026-12-04T11:00:00Z", rank: null, isManual: true, manualRank: null },
    ];
    const merged = mergeAndRankExamResults([...autoRows, ...manualRows]);
    assert.deepEqual(
      merged.map((r) => ({ id: r.id, rank: r.rank })),
      [
        { id: "m1", rank: 1 },
        { id: "a1", rank: 2 },
        { id: "a2", rank: 3 },
      ],
    );
  });

  it("pins a manual entry to manualRank=1 and pushes existing #1 down to #2", () => {
    const rows = [
      { id: "a1", obtained: 91.25, timeTakenSeconds: 1000, submittedAt: "2026-12-04T10:00:00Z", rank: 1 },
      { id: "a2", obtained: 89.5, timeTakenSeconds: 1200, submittedAt: "2026-12-04T10:05:00Z", rank: 2 },
      { id: "m1", obtained: 85, timeTakenSeconds: null, submittedAt: "2026-12-04T11:00:00Z", rank: null, isManual: true, manualRank: 1 },
    ];
    const merged = mergeAndRankExamResults(rows);
    assert.deepEqual(
      merged.map((r) => ({ id: r.id, rank: r.rank })),
      [
        { id: "m1", rank: 1 },
        { id: "a1", rank: 2 },
        { id: "a2", rank: 3 },
      ],
    );
  });
});

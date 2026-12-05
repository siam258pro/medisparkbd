/**
 * Pure types, tie-aware ranking calculator, and search/sort helpers for
 * Manual Exam Ranking Management. Zero server/DB imports so it can be shared
 * safely by backend services, client components, and unit tests.
 */

export type ManualRankingEntryRaw = {
  id: number;
  examId: string;
  studentName: string;
  institution: string | null;
  rollNumber: string | null;
  totalMarks: number | null;
  obtainedMarks: number;
  /** Optional admin-specified rank override; null = auto-calculated by marks. */
  manualRank: number | null;
  additionalInfo: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ManualRankingEntry = ManualRankingEntryRaw & {
  /** Final displayed rank (manualRank if provided, otherwise autoRank). */
  rank: number;
  /** Automatically calculated standard competition rank (1, 2, 2, 4). */
  autoRank: number;
  /** True when two or more entries share the exact same final rank. */
  isTied: boolean;
};

export type ManualRankingSortKey = "rank" | "marks_desc" | "marks_asc" | "name_asc";

export type ManualRankingExamOption = {
  id: string;
  title: string;
  kind: string;
  status: string;
  subject: string;
  totalMarks: number;
  manualRankingEnabled: boolean;
  entryCount: number;
};

/** Round marks to 2 decimal places for consistent tie comparisons. */
function roundMarks(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Computes standard competition tie ranking (1, 2, 2, 4) based on obtainedMarks
 * descending. If an admin supplied a positive integer `manualRank`, that value
 * becomes the entry's final `rank` while `autoRank` is still preserved.
 */
export function computeManualRankings(
  entries: ManualRankingEntryRaw[],
  sortBy: ManualRankingSortKey = "rank",
): ManualRankingEntry[] {
  if (entries.length === 0) return [];

  // 1. Sort by marks DESC (deterministic tie-breaker: name ASC, id ASC) to compute autoRank.
  const byMarks = [...entries].sort((a, b) => {
    const diff = roundMarks(b.obtainedMarks) - roundMarks(a.obtainedMarks);
    if (diff !== 0) return diff;
    const nameDiff = a.studentName.localeCompare(b.studentName, undefined, { sensitivity: "base" });
    if (nameDiff !== 0) return nameDiff;
    return a.id - b.id;
  });

  const autoRankById = new Map<number, number>();
  let prevMarks: number | null = null;
  let currentRank = 0;

  byMarks.forEach((entry, index) => {
    const marks = roundMarks(entry.obtainedMarks);
    if (prevMarks === null || marks !== prevMarks) {
      currentRank = index + 1;
      prevMarks = marks;
    }
    autoRankById.set(entry.id, currentRank);
  });

  // 2. Resolve final rank (manualRank override if valid positive integer, else autoRank).
  const withRanks = byMarks.map((entry) => {
    const autoRank = autoRankById.get(entry.id) ?? 1;
    const hasManual =
      typeof entry.manualRank === "number" &&
      Number.isInteger(entry.manualRank) &&
      entry.manualRank > 0;
    const rank = hasManual ? entry.manualRank! : autoRank;
    return {
      ...entry,
      rank,
      autoRank,
      isTied: false,
    };
  });

  // 3. Flag tied ranks (2+ entries sharing the same final rank).
  const rankCounts = new Map<number, number>();
  for (const item of withRanks) {
    rankCounts.set(item.rank, (rankCounts.get(item.rank) ?? 0) + 1);
  }
  for (const item of withRanks) {
    item.isTied = (rankCounts.get(item.rank) ?? 0) > 1;
  }

  // 4. Sort according to requested sort key.
  withRanks.sort((a, b) => {
    if (sortBy === "marks_desc") {
      const diff = roundMarks(b.obtainedMarks) - roundMarks(a.obtainedMarks);
      if (diff !== 0) return diff;
      return a.rank - b.rank || a.studentName.localeCompare(b.studentName);
    }
    if (sortBy === "marks_asc") {
      const diff = roundMarks(a.obtainedMarks) - roundMarks(b.obtainedMarks);
      if (diff !== 0) return diff;
      return a.rank - b.rank || a.studentName.localeCompare(b.studentName);
    }
    if (sortBy === "name_asc") {
      const nameDiff = a.studentName.localeCompare(b.studentName, undefined, { sensitivity: "base" });
      if (nameDiff !== 0) return nameDiff;
      return a.rank - b.rank;
    }
    // Default: "rank" — rank ASC, obtainedMarks DESC, name ASC, id ASC
    if (a.rank !== b.rank) return a.rank - b.rank;
    const diff = roundMarks(b.obtainedMarks) - roundMarks(a.obtainedMarks);
    if (diff !== 0) return diff;
    const nameDiff = a.studentName.localeCompare(b.studentName, undefined, { sensitivity: "base" });
    if (nameDiff !== 0) return nameDiff;
    return a.id - b.id;
  });

  return withRanks;
}

/** Filter ranking entries by student name, institution, roll number, or additional info. */
export function filterManualRankings(
  entries: ManualRankingEntry[],
  searchQuery: string,
): ManualRankingEntry[] {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return entries;
  return entries.filter((entry) => {
    return (
      entry.studentName.toLowerCase().includes(q) ||
      (entry.institution ?? "").toLowerCase().includes(q) ||
      (entry.rollNumber ?? "").toLowerCase().includes(q) ||
      (entry.additionalInfo ?? "").toLowerCase().includes(q) ||
      String(entry.rank) === q
    );
  });
}

/** Format an ordinal rank label (1st, 2nd, 3rd, 4th...). */
export function formatOrdinalRank(rank: number): string {
  const rem100 = rank % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}

export type MergeableResultRow = {
  obtained: number;
  timeTakenSeconds: number | null;
  submittedAt: string;
  rank: number | null;
  manualRank?: number | null;
  isManual?: boolean;
};

/**
 * Merges automatic exam results with manual ranking entries and recalculates
 * 1-based ranks so inserting a higher-scoring (or pinned-rank) manual student
 * automatically shifts lower-ranked participants down.
 *
 * Rules:
 * - Entries with an explicit positive `manualRank` are pinned to their requested
 *   1-based slot (clamped to [1, totalCount]).
 * - Remaining entries (auto + auto-ranked manual) are sorted by `obtained` DESC,
 *   then `timeTakenSeconds` ASC (nulls last), then `submittedAt` ASC, and fill
 *   the remaining slots in order.
 */
export function mergeAndRankExamResults<T extends MergeableResultRow>(rows: T[]): T[] {
  if (rows.length === 0) return [];

  const pinned = rows
    .filter((r) => typeof r.manualRank === "number" && Number.isInteger(r.manualRank) && r.manualRank >= 1)
    .sort((a, b) => (a.manualRank! - b.manualRank!) || (roundMarks(b.obtained) - roundMarks(a.obtained)));

  const unpinned = rows
    .filter((r) => !(typeof r.manualRank === "number" && Number.isInteger(r.manualRank) && r.manualRank >= 1))
    .sort((a, b) => {
      const scoreDiff = roundMarks(b.obtained) - roundMarks(a.obtained);
      if (scoreDiff !== 0) return scoreDiff;
      const ta = a.timeTakenSeconds ?? Number.MAX_SAFE_INTEGER;
      const tb = b.timeTakenSeconds ?? Number.MAX_SAFE_INTEGER;
      if (ta !== tb) return ta - tb;
      return a.submittedAt.localeCompare(b.submittedAt);
    });

  const ordered: (T | null)[] = new Array(rows.length).fill(null);

  // Place pinned manual entries at their requested 1-based positions (or next free slot if taken).
  for (const item of pinned) {
    let idx = Math.min(Math.max(item.manualRank! - 1, 0), ordered.length - 1);
    while (idx < ordered.length && ordered[idx] !== null) idx += 1;
    if (idx >= ordered.length) {
      idx = ordered.findIndex((slot) => slot === null);
    }
    if (idx !== -1) ordered[idx] = item;
  }

  // Fill remaining slots with score-sorted unpinned rows.
  let uIdx = 0;
  for (let i = 0; i < ordered.length; i += 1) {
    if (ordered[i] === null && uIdx < unpinned.length) {
      ordered[i] = unpinned[uIdx++];
    }
  }

  return ordered
    .filter((item): item is T => item !== null)
    .map((item, index) => ({
      ...item,
      rank: index + 1,
    }));
}

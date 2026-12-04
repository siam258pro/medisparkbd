import { exec, query } from "@/lib/mysql";
import { fetchExamById, fetchExams } from "@/lib/exams-admin";
import {
  computeManualRankings,
  type ManualRankingEntry,
  type ManualRankingEntryRaw,
  type ManualRankingExamOption,
} from "@/lib/manual-ranking-pure";

let tablesReady = false;

export async function ensureManualRankingTables(): Promise<void> {
  if (tablesReady) return;
  await exec(`CREATE TABLE IF NOT EXISTS manual_exam_ranking_settings (
    exam_id VARCHAR(64) NOT NULL PRIMARY KEY,
    enabled TINYINT(1) NOT NULL DEFAULT 0,
    updated_by VARCHAR(128) NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await exec(`CREATE TABLE IF NOT EXISTS manual_exam_rankings (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    exam_id VARCHAR(64) NOT NULL,
    student_name VARCHAR(255) NOT NULL,
    institution VARCHAR(255) NULL,
    roll_number VARCHAR(100) NULL,
    total_marks DECIMAL(8,2) NULL,
    obtained_marks DECIMAL(8,2) NOT NULL,
    manual_rank INT NULL,
    additional_info TEXT NULL,
    created_by VARCHAR(128) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_manual_rankings_exam_marks (exam_id, obtained_marks DESC, id ASC)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  tablesReady = true;
}

type DbManualRankingRow = {
  id: number | string;
  exam_id: string;
  student_name: string;
  institution: string | null;
  roll_number: string | null;
  total_marks: number | string | null;
  obtained_marks: number | string;
  manual_rank: number | null;
  additional_info: string | null;
  created_at: Date | string;
  updated_at: Date | string;
};

function toIso(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

function mapRow(row: DbManualRankingRow): ManualRankingEntryRaw {
  const totalParsed =
    row.total_marks === null || row.total_marks === undefined
      ? null
      : Number(row.total_marks);
  const manualRankParsed =
    row.manual_rank === null || row.manual_rank === undefined
      ? null
      : Number(row.manual_rank);

  return {
    id: Number(row.id),
    examId: row.exam_id,
    studentName: row.student_name,
    institution: row.institution || null,
    rollNumber: row.roll_number || null,
    totalMarks: totalParsed !== null && Number.isFinite(totalParsed) ? totalParsed : null,
    obtainedMarks: Number(row.obtained_marks) || 0,
    manualRank:
      manualRankParsed !== null && Number.isInteger(manualRankParsed) && manualRankParsed > 0
        ? manualRankParsed
        : null,
    additionalInfo: row.additional_info || null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

export type ManualRankingInput = {
  examId: string;
  studentName: string;
  institution?: string | null;
  rollNumber?: string | null;
  totalMarks?: number | null;
  obtainedMarks: number;
  manualRank?: number | null;
  additionalInfo?: string | null;
};

function cleanOptionalText(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function parseOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function validateManualRankingInput(
  raw: Record<string, unknown>,
  requireExamId: boolean,
): ManualRankingInput {
  const examId = typeof raw.examId === "string" ? raw.examId.trim() : "";
  if (requireExamId && (!examId || examId.length > 64)) {
    throw new Error("A valid exam must be selected.");
  }

  const studentName = typeof raw.studentName === "string" ? raw.studentName.trim() : "";
  if (!studentName) {
    throw new Error("Student Name is required.");
  }
  if (studentName.length > 255) {
    throw new Error("Student Name is too long (max 255 characters).");
  }

  const obtainedRaw = raw.obtainedMarks;
  if (obtainedRaw === null || obtainedRaw === undefined || obtainedRaw === "") {
    throw new Error("Obtained Marks is required.");
  }
  const obtainedMarks = Number(obtainedRaw);
  if (!Number.isFinite(obtainedMarks)) {
    throw new Error("Obtained Marks must be a valid number.");
  }

  const totalMarks = parseOptionalNumber(raw.totalMarks);
  if (totalMarks !== null && totalMarks < 0) {
    throw new Error("Total Marks cannot be negative.");
  }

  const manualRankRaw = parseOptionalNumber(raw.manualRank);
  if (manualRankRaw !== null && (!Number.isInteger(manualRankRaw) || manualRankRaw < 1)) {
    throw new Error("Rank Position must be a positive whole number (or leave blank for automatic rank).");
  }

  return {
    examId,
    studentName,
    institution: cleanOptionalText(raw.institution, 255),
    rollNumber: cleanOptionalText(raw.rollNumber, 100),
    totalMarks,
    obtainedMarks: Math.round(obtainedMarks * 100) / 100,
    manualRank: manualRankRaw,
    additionalInfo: cleanOptionalText(raw.additionalInfo, 2000),
  };
}

/** List all exams with their manual ranking enabled status and student count (Admin). */
export async function listExamsForManualRanking(): Promise<ManualRankingExamOption[]> {
  await ensureManualRankingTables();
  const [exams, settingsRows, countRows] = await Promise.all([
    fetchExams(),
    query<{ exam_id: string; enabled: number | boolean }[]>(
      `SELECT exam_id, enabled FROM manual_exam_ranking_settings`,
    ).catch(() => []),
    query<{ exam_id: string; cnt: number | string }[]>(
      `SELECT exam_id, COUNT(*) AS cnt FROM manual_exam_rankings GROUP BY exam_id`,
    ).catch(() => []),
  ]);

  const enabledMap = new Map(settingsRows.map((r) => [r.exam_id, Boolean(r.enabled)]));
  const countMap = new Map(countRows.map((r) => [r.exam_id, Number(r.cnt) || 0]));

  return exams.map((ex) => ({
    id: ex.id,
    title: ex.title,
    kind: ex.kind,
    status: ex.status,
    subject: ex.subject,
    totalMarks: ex.totalMarks,
    manualRankingEnabled: enabledMap.get(ex.id) ?? false,
    entryCount: countMap.get(ex.id) ?? 0,
  }));
}

export async function isManualRankingEnabled(examId: string): Promise<boolean> {
  if (!examId || examId.length > 64) return false;
  try {
    await ensureManualRankingTables();
    const rows = await query<{ enabled: number | boolean }[]>(
      `SELECT enabled FROM manual_exam_ranking_settings WHERE exam_id = ? LIMIT 1`,
      [examId],
    );
    return Boolean(rows[0]?.enabled);
  } catch {
    return false;
  }
}

export async function setManualRankingEnabled(
  examId: string,
  enabled: boolean,
  adminUid: string,
): Promise<boolean> {
  await ensureManualRankingTables();
  const exam = await fetchExamById(examId);
  if (!exam) throw new Error("Exam not found.");
  await exec(
    `INSERT INTO manual_exam_ranking_settings (exam_id, enabled, updated_by)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE enabled = VALUES(enabled), updated_by = VALUES(updated_by)`,
    [examId, enabled ? 1 : 0, adminUid],
  );
  return enabled;
}

export async function getManualRankingForExam(examId: string): Promise<{
  exam: {
    id: string;
    title: string;
    subject: string;
    courseType: string;
    totalMarks: number;
    status: string;
  } | null;
  enabled: boolean;
  entries: ManualRankingEntry[];
}> {
  await ensureManualRankingTables();
  const exam = await fetchExamById(examId);
  if (!exam) {
    return { exam: null, enabled: false, entries: [] };
  }

  const [settingRows, entryRows] = await Promise.all([
    query<{ enabled: number | boolean }[]>(
      `SELECT enabled FROM manual_exam_ranking_settings WHERE exam_id = ? LIMIT 1`,
      [examId],
    ),
    query<DbManualRankingRow[]>(
      `SELECT id, exam_id, student_name, institution, roll_number,
              total_marks, obtained_marks, manual_rank, additional_info,
              created_at, updated_at
         FROM manual_exam_rankings
        WHERE exam_id = ?
        ORDER BY obtained_marks DESC, id ASC`,
      [examId],
    ),
  ]);

  const enabled = Boolean(settingRows[0]?.enabled);
  const raw = entryRows.map(mapRow);
  const entries = computeManualRankings(raw, "rank");

  return {
    exam: {
      id: exam.id,
      title: exam.title,
      subject: exam.subject,
      courseType: exam.courseType,
      totalMarks: exam.totalMarks,
      status: exam.status,
    },
    enabled,
    entries,
  };
}

export async function addManualRankingEntry(
  input: ManualRankingInput,
  adminUid: string,
): Promise<ManualRankingEntry[]> {
  await ensureManualRankingTables();
  const exam = await fetchExamById(input.examId);
  if (!exam) throw new Error("Exam not found.");

  await exec(
    `INSERT INTO manual_exam_rankings
       (exam_id, student_name, institution, roll_number, total_marks, obtained_marks, manual_rank, additional_info, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.examId,
      input.studentName,
      input.institution ?? null,
      input.rollNumber ?? null,
      input.totalMarks ?? exam.totalMarks ?? null,
      input.obtainedMarks,
      input.manualRank ?? null,
      input.additionalInfo ?? null,
      adminUid,
    ],
  );

  const data = await getManualRankingForExam(input.examId);
  return data.entries;
}

export async function updateManualRankingEntry(
  id: number,
  input: ManualRankingInput,
): Promise<{ examId: string; entries: ManualRankingEntry[] }> {
  await ensureManualRankingTables();
  const existing = await query<{ exam_id: string }[]>(
    `SELECT exam_id FROM manual_exam_rankings WHERE id = ? LIMIT 1`,
    [id],
  );
  const examId = existing[0]?.exam_id;
  if (!examId) throw new Error("Ranking entry not found.");

  await exec(
    `UPDATE manual_exam_rankings
        SET student_name = ?,
            institution = ?,
            roll_number = ?,
            total_marks = ?,
            obtained_marks = ?,
            manual_rank = ?,
            additional_info = ?
      WHERE id = ?`,
    [
      input.studentName,
      input.institution ?? null,
      input.rollNumber ?? null,
      input.totalMarks ?? null,
      input.obtainedMarks,
      input.manualRank ?? null,
      input.additionalInfo ?? null,
      id,
    ],
  );

  const data = await getManualRankingForExam(examId);
  return { examId, entries: data.entries };
}

export async function deleteManualRankingEntry(
  id: number,
): Promise<{ examId: string; entries: ManualRankingEntry[] }> {
  await ensureManualRankingTables();
  const existing = await query<{ exam_id: string }[]>(
    `SELECT exam_id FROM manual_exam_rankings WHERE id = ? LIMIT 1`,
    [id],
  );
  const examId = existing[0]?.exam_id;
  if (!examId) throw new Error("Ranking entry not found.");

  await exec(`DELETE FROM manual_exam_rankings WHERE id = ?`, [id]);

  const data = await getManualRankingForExam(examId);
  return { examId, entries: data.entries };
}

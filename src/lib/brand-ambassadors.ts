import { exec, query } from "@/lib/mysql";

// Admin Panel → Brand Ambassador.
// Ambassadors are references to EXISTING registered users (`students.uid`).
// Each session keeps its own membership list (`brand_ambassador_members`);
// the same student can belong to multiple sessions, and removing a membership
// never touches the student record.

export const DEFAULT_BRAND_AMBASSADOR_SESSIONS: ReadonlyArray<{
  id: string;
  name: string;
  startYear: number;
  endYear: number;
}> = [
  { id: "2026-2027", name: "Session 2026–2027", startYear: 2026, endYear: 2027 },
  { id: "2027-2028", name: "Session 2027–2028", startYear: 2027, endYear: 2028 },
  { id: "2028-2029", name: "Session 2028–2029", startYear: 2028, endYear: 2029 },
  { id: "2029-2030", name: "Session 2029–2030", startYear: 2029, endYear: 2030 },
  { id: "2030-2031", name: "Session 2030–2031", startYear: 2030, endYear: 2031 },
];

export class BrandAmbassadorError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "BrandAmbassadorError";
    this.status = status;
  }
}

export type BrandAmbassadorSession = {
  id: string;
  name: string;
  startYear: number;
  endYear: number;
  ambassadorCount: number;
  createdAt: number | null;
};

export type BrandAmbassador = {
  id: number;
  sessionId: string;
  uid: string;
  serial: number;
  studentId: string;
  fullName: string;
  institution: string;
  gender: string;
  phoneNumber: string;
  email: string;
  hscBatch: string;
  studentLevel: string;
  facebookUrl: string | null;
  profilePictureUrl: string | null;
  addedAt: number | null;
  addedByEmail: string;
};

let schemaPromise: Promise<void> | null = null;

function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await exec(`CREATE TABLE IF NOT EXISTS brand_ambassador_sessions (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        name VARCHAR(128) NOT NULL,
        start_year INT NOT NULL,
        end_year INT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY brand_ambassador_sessions_years_unique (start_year, end_year)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      await exec(`CREATE TABLE IF NOT EXISTS brand_ambassador_members (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        session_id VARCHAR(64) NOT NULL,
        student_uid VARCHAR(191) NOT NULL,
        added_by_uid VARCHAR(191) NOT NULL DEFAULT '',
        added_by_email VARCHAR(191) NOT NULL DEFAULT '',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY brand_ambassador_members_session_student_unique (session_id, student_uid),
        KEY brand_ambassador_members_session_idx (session_id),
        CONSTRAINT brand_ambassador_members_session_fk
          FOREIGN KEY (session_id) REFERENCES brand_ambassador_sessions (id) ON DELETE CASCADE,
        CONSTRAINT brand_ambassador_members_student_fk
          FOREIGN KEY (student_uid) REFERENCES students (uid) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      for (const session of DEFAULT_BRAND_AMBASSADOR_SESSIONS) {
        await exec(
          `INSERT IGNORE INTO brand_ambassador_sessions (id, name, start_year, end_year)
           VALUES (?, ?, ?, ?)`,
          [session.id, session.name, session.startYear, session.endYear],
        );
      }
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

function parseTime(value: unknown): number | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

type SessionRow = {
  id: string;
  name: string;
  start_year: number;
  end_year: number;
  created_at: Date | string | null;
  ambassador_count?: number | string | null;
};

function mapSession(row: SessionRow): BrandAmbassadorSession {
  return {
    id: row.id,
    name: row.name,
    startYear: Number(row.start_year) || 0,
    endYear: Number(row.end_year) || 0,
    ambassadorCount: Number(row.ambassador_count ?? 0) || 0,
    createdAt: parseTime(row.created_at),
  };
}

export async function listBrandAmbassadorSessions(): Promise<
  BrandAmbassadorSession[]
> {
  await ensureSchema();
  const rows = await query<SessionRow[]>(
    `SELECT s.id, s.name, s.start_year, s.end_year, s.created_at,
            COUNT(m.id) AS ambassador_count
     FROM brand_ambassador_sessions s
     LEFT JOIN brand_ambassador_members m ON m.session_id = s.id
     GROUP BY s.id, s.name, s.start_year, s.end_year, s.created_at
     ORDER BY s.start_year ASC, s.end_year ASC`,
    undefined,
    { cache: false },
  );
  return rows.map(mapSession);
}

export async function getBrandAmbassadorSession(
  sessionId: string,
): Promise<BrandAmbassadorSession | null> {
  await ensureSchema();
  const rows = await query<SessionRow[]>(
    `SELECT s.id, s.name, s.start_year, s.end_year, s.created_at,
            COUNT(m.id) AS ambassador_count
     FROM brand_ambassador_sessions s
     LEFT JOIN brand_ambassador_members m ON m.session_id = s.id
     WHERE s.id = ?
     GROUP BY s.id, s.name, s.start_year, s.end_year, s.created_at
     LIMIT 1`,
    [sessionId],
    { cache: false },
  );
  return rows[0] ? mapSession(rows[0]) : null;
}

export async function createBrandAmbassadorSession(
  input: { startYear?: unknown; endYear?: unknown },
): Promise<BrandAmbassadorSession> {
  await ensureSchema();
  const startYear = Number(input.startYear);
  const endYear = Number(input.endYear ?? startYear + 1);
  if (
    !Number.isInteger(startYear) ||
    startYear < 2000 ||
    startYear > 2200
  ) {
    throw new BrandAmbassadorError("Start year must be between 2000 and 2200.");
  }
  if (!Number.isInteger(endYear) || endYear !== startYear + 1) {
    throw new BrandAmbassadorError(
      "End year must be exactly one year after the start year.",
    );
  }
  const id = `${startYear}-${endYear}`;
  const name = `Session ${startYear}–${endYear}`;
  try {
    await exec(
      `INSERT INTO brand_ambassador_sessions (id, name, start_year, end_year)
       VALUES (?, ?, ?, ?)`,
      [id, name, startYear, endYear],
    );
  } catch (error: unknown) {
    if ((error as { code?: string })?.code === "ER_DUP_ENTRY") {
      throw new BrandAmbassadorError("This session already exists.", 409);
    }
    throw error;
  }
  const created = await getBrandAmbassadorSession(id);
  if (!created) {
    throw new BrandAmbassadorError("Could not create the session.", 500);
  }
  return created;
}

type MemberRow = {
  id: number;
  session_id: string;
  student_uid: string;
  added_by_email: string | null;
  created_at: Date | string | null;
  student_id: string;
  full_name: string;
  gender: string;
  institution: string;
  hsc_batch: string;
  student_level?: string | null;
  contact_number: string | null;
  email: string | null;
  facebook_url: string | null;
  profile_picture_url: string | null;
};

async function fetchMemberRows(sessionId: string): Promise<MemberRow[]> {
  try {
    return await query<MemberRow[]>(
      `SELECT m.id, m.session_id, m.student_uid, m.added_by_email, m.created_at,
              s.student_id, s.full_name, s.gender, s.institution, s.hsc_batch,
              s.student_level, s.contact_number, s.email, s.facebook_url,
              s.profile_picture_url
       FROM brand_ambassador_members m
       INNER JOIN students s ON s.uid = m.student_uid
       WHERE m.session_id = ?
       ORDER BY m.id ASC`,
      [sessionId],
      { cache: false },
    );
  } catch {
    // `student_level` may not be migrated yet — retry without it.
    return await query<MemberRow[]>(
      `SELECT m.id, m.session_id, m.student_uid, m.added_by_email, m.created_at,
              s.student_id, s.full_name, s.gender, s.institution, s.hsc_batch,
              s.contact_number, s.email, s.facebook_url,
              s.profile_picture_url
       FROM brand_ambassador_members m
       INNER JOIN students s ON s.uid = m.student_uid
       WHERE m.session_id = ?
       ORDER BY m.id ASC`,
      [sessionId],
      { cache: false },
    );
  }
}

/**
 * List a session's ambassadors with chronological serial numbers.
 * Serial numbers are derived from the full ordered membership list, so
 * searching never renumbers rows and removing a member automatically
 * renumbers the remaining visible list.
 */
export async function listSessionBrandAmbassadors(
  sessionId: string,
  search?: string,
): Promise<{
  total: number;
  ambassadors: BrandAmbassador[];
  memberUids: string[];
}> {
  await ensureSchema();
  const rows = await fetchMemberRows(sessionId);
  const all: BrandAmbassador[] = rows.map((row, index) => ({
    id: Number(row.id),
    sessionId: row.session_id,
    uid: row.student_uid,
    serial: index + 1,
    studentId: row.student_id ?? "",
    fullName: row.full_name ?? "",
    institution: row.institution ?? "",
    gender: row.gender ?? "",
    phoneNumber: row.contact_number ?? "",
    email: row.email ?? "",
    hscBatch: row.hsc_batch ?? "",
    studentLevel: row.student_level ?? "",
    facebookUrl: row.facebook_url ?? null,
    profilePictureUrl: row.profile_picture_url ?? null,
    addedAt: parseTime(row.created_at),
    addedByEmail: row.added_by_email ?? "",
  }));
  const memberUids = all.map((item) => item.uid);
  const term = search?.trim().toLowerCase() ?? "";
  if (!term) {
    return { total: all.length, ambassadors: all, memberUids };
  }
  const filtered = all.filter((item) =>
    [item.fullName, item.phoneNumber, item.email, item.institution, item.studentId]
      .join(" ")
      .toLowerCase()
      .includes(term),
  );
  return { total: all.length, ambassadors: filtered, memberUids };
}

export async function addBrandAmbassador(
  sessionId: string,
  uid: string,
  admin: { uid: string; email?: string | null },
): Promise<void> {
  await ensureSchema();
  const session = await getBrandAmbassadorSession(sessionId);
  if (!session) {
    throw new BrandAmbassadorError("Session not found.", 404);
  }
  const studentRows = await query<{ uid: string }[]>(
    `SELECT uid FROM students WHERE uid = ? LIMIT 1`,
    [uid],
    { cache: false },
  );
  if (studentRows.length === 0) {
    throw new BrandAmbassadorError(
      "This user is not a registered MediSpark user.",
      404,
    );
  }
  try {
    await exec(
      `INSERT INTO brand_ambassador_members
        (session_id, student_uid, added_by_uid, added_by_email)
       VALUES (?, ?, ?, ?)`,
      [sessionId, uid, admin.uid, admin.email ?? ""],
    );
  } catch (error: unknown) {
    if ((error as { code?: string })?.code === "ER_DUP_ENTRY") {
      throw new BrandAmbassadorError(
        "This user is already a Brand Ambassador for this session.",
        409,
      );
    }
    throw error;
  }
}

/** Removes the user from this session only — the student account is untouched. */
export async function removeBrandAmbassador(
  sessionId: string,
  uid: string,
): Promise<void> {
  await ensureSchema();
  const result = await exec(
    `DELETE FROM brand_ambassador_members WHERE session_id = ? AND student_uid = ?`,
    [sessionId, uid],
  );
  if (result.affectedRows === 0) {
    throw new BrandAmbassadorError(
      "This user is not a Brand Ambassador in this session.",
      404,
    );
  }
}

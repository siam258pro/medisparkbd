import { query } from "@/lib/mysql";

/**
 * Single live statistic retained from the old "MediSpark at a Glance" section:
 * Students Guided = configured base count + registered student rows.
 */
export async function fetchStudentsGuidedCount(): Promise<number> {
  try {
    const [baseRow, studentRow] = await Promise.all([
      query<{ base_student_count: number }[]>(
        `SELECT base_student_count FROM website_settings WHERE id = 'active' LIMIT 1`,
      ).catch(() => []),
      query<{ n: number }[]>(`SELECT COUNT(*) AS n FROM students`).catch(() => []),
    ]);
    const baseCount = Number(baseRow[0]?.base_student_count) || 0;
    const studentCount = Number(studentRow[0]?.n) || 0;
    return baseCount + studentCount;
  } catch {
    return 0;
  }
}

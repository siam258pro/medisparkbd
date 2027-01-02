// MediSpark student levels (categories) + batch helpers shared by
// registration, profile view and the profile API.
// Stored in students.student_level.

export const STUDENT_LEVELS = [
  "MBBS Academic",
  "Medical Admission",
] as const;

export type StudentLevel = (typeof STUDENT_LEVELS)[number];

export function isStudentLevel(value: unknown): value is StudentLevel {
  return (STUDENT_LEVELS as readonly string[]).includes(value as string);
}

/** Legacy rows may hold old level names — map them safely to the current two levels. */
export function resolveStudentLevel(
  studentLevel: string | null | undefined,
  legacyBatch?: string,
): StudentLevel {
  if (isStudentLevel(studentLevel)) return studentLevel;
  const level = (studentLevel ?? "").toLowerCase();
  const batch = (legacyBatch ?? "").toLowerCase();
  if (level.includes("admission") || batch.startsWith("varsity")) {
    return "Medical Admission";
  }
  return "MBBS Academic";
}

/** "Academic Batch" vs "Admission Batch" depending on the level. */
export function batchLabelFor(level: string): string {
  return isStudentLevel(level) && level.endsWith("Academic")
    ? "Academic Batch"
    : "Admission Batch";
}

export function getCurrentYear(): number {
  return new Date().getFullYear();
}

/** Batch years offered at registration (current year −6 … +2). */
export function batchYearOptions(): string[] {
  const currentYear = getCurrentYear();
  const years: string[] = [];
  for (let year = currentYear - 6; year <= currentYear + 2; year++) {
    years.push(String(year));
  }
  return years;
}

import type { QaSubject } from "./qa";

export const GUIDELINE_SUBJECT_ID = "guideline";

export function isGuidelineSubjectName(name: string): boolean {
  return name.trim().toLowerCase() === "guideline";
}

export const CANONICAL_QA_SUBJECTS: QaSubject[] = [
  { id: "anatomy", name: "Anatomy", order: 1, icon: "bone" },
  { id: "physiology", name: "Physiology", order: 2, icon: "heart-pulse" },
  { id: "biochemistry", name: "Biochemistry", order: 3, icon: "atom" },
  { id: "guideline", name: "Guideline", order: 4, icon: "book-open" },
];

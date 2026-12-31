import type { Metadata } from "next";
import ExamLandingTabs from "@/components/ExamLandingTabs";
import {
  fetchFreshPublicExams,
  resolveExamCategoryRow,
} from "@/lib/public-exams-server";
import { isLiveFreeExam } from "@/lib/public-exam-structure";
import type { PublicExam } from "@/lib/public-exams";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Public Exam",
  description:
    "MediSpark public exams — model tests and mock exams for HSC academic and medical admission students.",
};

const FREE_EXAM_CATEGORY_KEYS = {
  mbbs: "mbbs-academic",
  medical: "medical-admission",
} as const;

async function loadLiveFreeExams(key: string, nowMs: number): Promise<PublicExam[]> {
  try {
    const row = await resolveExamCategoryRow(key);
    if (!row) return [];
    const exams = await fetchFreshPublicExams({ categoryId: row.id });
    return exams.filter((exam) => isLiveFreeExam(exam, nowMs));
  } catch (error) {
    console.error(`[exam] could not load ${key} exams:`, error);
    return [];
  }
}

/**
 * Dedicated Public Exam landing page — opens from the Navbar / Hamburger
 * Menu and the bottom navigation Exams item. Two segments at the top:
 * "Free Exams" (default, directly lists currently Live exams with All /
 * MBBS Academic / Medical Admission filters) and "Courses Exams"
 * (enrolled-course exam flow, unchanged).
 */
export default async function ExamPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  // eslint-disable-next-line react-hooks/purity
  const nowMs = Date.now();
  const [mbbsExams, medicalExams] = await Promise.all([
    loadLiveFreeExams(FREE_EXAM_CATEGORY_KEYS.mbbs, nowMs),
    loadLiveFreeExams(FREE_EXAM_CATEGORY_KEYS.medical, nowMs),
  ]);
  const tab = (await searchParams)?.tab === "enrolled" ? "enrolled" : "free";
  return (
    <main className="flex-1 bg-dark-950">
      <ExamLandingTabs
        initialMbbsExams={mbbsExams}
        initialMedicalExams={medicalExams}
        serverNowMs={nowMs}
        initialTab={tab}
      />
    </main>
  );
}

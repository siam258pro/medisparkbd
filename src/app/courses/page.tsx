import type { Metadata } from "next";
import CoursesView from "@/components/CoursesView";
import { getLivePublicCourses } from "@/lib/course-catalog";
import { fetchBatchFilterOptions } from "@/lib/course-filters";

// Cached at the edge; admin changes appear within 60s. Category/kind URL
// filters are applied client-side (see CoursesView) so this stays static.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Courses",
  description:
    "Explore MediSpark courses — MBBS academic, SSC academic, HSC academic, medical admission and university admission preparation programs.",
};

export default async function CoursesPage() {
  const [courses, sscOptions, hscOptions] = await Promise.all([
    getLivePublicCourses(),
    fetchBatchFilterOptions("ssc"),
    fetchBatchFilterOptions("hsc"),
  ]);

  return (
    <CoursesView
      courses={courses}
      sscFilterOptions={sscOptions}
      hscFilterOptions={hscOptions}
    />
  );
}

import type { Metadata } from "next";
import CoursesView from "@/components/CoursesView";
import { fetchCourseCategoryCounts, getLivePublicCourses } from "@/lib/course-catalog";
import {
  fetchActiveCourseCategories,
  getCourseCategoryDisplayName,
} from "@/lib/course-categories-store";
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
  const [courses, categories, sscOptions, hscOptions, counts] = await Promise.all([
    getLivePublicCourses(),
    fetchActiveCourseCategories(),
    fetchBatchFilterOptions("ssc"),
    fetchBatchFilterOptions("hsc"),
    fetchCourseCategoryCounts(),
  ]);

  return (
    <CoursesView
      courses={courses}
      categories={categories.map((category) => ({
        id: category.id,
        slug: category.slug,
        name: getCourseCategoryDisplayName(category),
        description: category.description,
        imageUrl: category.imageUrl,
        href: category.href,
      }))}
      sscFilterOptions={sscOptions}
      hscFilterOptions={hscOptions}
      counts={counts}
    />
  );
}

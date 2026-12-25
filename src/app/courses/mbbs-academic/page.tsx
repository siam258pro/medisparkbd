import type { Metadata } from "next";
import BatchCourseList from "@/components/BatchCourseList";
import { fetchBatchFilterOptions } from "@/lib/course-filters";
import { getLivePublicCourses } from "@/lib/course-catalog";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "MBBS Academic Courses",
  description:
    "Browse MediSpark MBBS academic courses by batch — subject-wise learning support, study resources and mentorship for medical students.",
};

export default async function MbbsAcademicCoursesPage() {
  const [filterOptions, allCourses] = await Promise.all([
    fetchBatchFilterOptions("hsc"),
    getLivePublicCourses(),
  ]);
  const mbbsCourses = allCourses.filter(
    (course) => course.category === "MBBS Academic",
  );

  return (
    <main className="flex-1 bg-dark-950">
      <section className="mx-auto max-w-6xl px-4 pt-4 pb-10 sm:px-6 sm:pt-6">
        <div className="mt-4">
          <BatchCourseList options={filterOptions} courses={mbbsCourses} />
        </div>
      </section>
    </main>
  );
}

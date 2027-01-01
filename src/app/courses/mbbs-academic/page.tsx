import type { Metadata } from "next";
import BatchCourseList from "@/components/BatchCourseList";
import { COURSE_PHASE_FILTER_OPTIONS } from "@/lib/courses";
import { getLivePublicCourses } from "@/lib/course-catalog";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "MBBS Academic Courses",
  description:
    "Browse MediSpark MBBS academic courses by phase — subject-wise learning support, study resources and mentorship for medical students.",
};

export default async function MbbsAcademicCoursesPage() {
  const allCourses = await getLivePublicCourses();
  const mbbsCourses = allCourses.filter(
    (course) => course.category === "MBBS Academic",
  );

  return (
    <main className="flex-1 bg-dark-950">
      <section className="mx-auto max-w-6xl px-4 pt-4 pb-10 sm:px-6 sm:pt-6">
        <div className="mt-4">
          <BatchCourseList
            courses={mbbsCourses}
            phaseOptions={COURSE_PHASE_FILTER_OPTIONS}
          />
        </div>
      </section>
    </main>
  );
}

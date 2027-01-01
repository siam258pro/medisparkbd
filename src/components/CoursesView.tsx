"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ContextCard from "./ContextCard";
import BatchCourseList from "@/components/BatchCourseList";
import CourseCard from "@/components/CourseCard";
import {
  batchFilterOptions,
  getPayableFee,
  COURSE_PHASE_FILTER_OPTIONS,
  type BatchFilterOption,
  type Course,
} from "@/lib/courses";

const CATEGORY_TYPES = {
  "mbbs-academic": "MBBS Academic",
  mbbs: "MBBS Academic",
  hsc: "HSC Academic",
  ssc: "SSC Academic",
  medical: "Medical Admission",
  varsity: "Varsity Admission",
} as const;

type CategoryParam = keyof typeof CATEGORY_TYPES;

const PROGRAM_FILTERS = ["All", "MBBS Academic", "Medical Admission"] as const;
type ProgramFilter = (typeof PROGRAM_FILTERS)[number];

function ProgramExplorer({ courses }: { courses: Course[] }) {
  const [activeFilter, setActiveFilter] = useState<ProgramFilter>("All");
  const visibleCourses =
    activeFilter === "All"
      ? courses
      : courses.filter((course) => course.category === activeFilter);

  return (
    <>
      <ContextCard
        title="Explore Our Programs"
        instruction="সব কোর্স একসাথে দেখুন অথবা প্রোগ্রাম অনুযায়ী ফিল্টার করুন।"
      />

      <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:overflow-visible sm:px-0">
        <div
          role="group"
          aria-label="Filter courses by program"
          className="flex flex-nowrap gap-2.5 sm:flex-wrap"
        >
          {PROGRAM_FILTERS.map((option) => {
            const active = activeFilter === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => setActiveFilter(option)}
                aria-pressed={active}
                className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-bold transition ${
                  active
                    ? "bg-primary-600 text-white shadow-md shadow-primary-900/25 hover:bg-primary-700"
                    : "border border-ink/15 bg-ink/5 font-semibold text-neutral-400 hover:border-primary-500/60 hover:text-heading"
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
      </div>

      {visibleCourses.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-ink/15 bg-dark-900/60 p-12 text-center">
          <p className="font-semibold text-heading">No courses found</p>
          <p className="mt-1 text-sm text-neutral-400">
            Courses for this program are coming soon.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCourses.map((course) => (
            <CourseCard key={course.slug} course={course} />
          ))}
        </div>
      )}
    </>
  );
}

function CoursesViewInner({
  courses,
  sscFilterOptions,
  hscFilterOptions,
}: {
  courses: Course[];
  sscFilterOptions?: BatchFilterOption[];
  hscFilterOptions?: BatchFilterOption[];
}) {
  // DB-managed filters (Admin -> Course Control -> Filter) with built-in fallback.
  const optionsFor = (scope: "ssc" | "hsc") =>
    (scope === "ssc" ? sscFilterOptions : hscFilterOptions)?.length
      ? scope === "ssc"
        ? sscFilterOptions!
        : hscFilterOptions!
      : batchFilterOptions[scope];
  const searchParams = useSearchParams();
  const category = searchParams.get("category")?.toLowerCase();
  const kind = searchParams.get("kind")?.toLowerCase();
  const courseType =
    category && category in CATEGORY_TYPES
      ? CATEGORY_TYPES[category as CategoryParam]
      : null;

  if (!courseType && kind === "paid") {
    const paidCourses = courses.filter((course) => getPayableFee(course) > 0);
    const seen = new Map<string, BatchFilterOption>();
    for (const option of [...optionsFor("ssc"), ...optionsFor("hsc")]) {
      if (!seen.has(option.id)) seen.set(option.id, option);
    }
    const batchOptions = [...seen.values()];
    return (
      <main className="flex-1 bg-dark-950">
        <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          <BatchCourseList options={batchOptions} courses={paidCourses} />
        </section>
      </main>
    );
  }

  if (courseType) {
    const typeCourses = courses.filter(
      (course) => course.category === courseType,
    );
    return (
      <main className="flex-1 bg-dark-950">
        <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          <BatchCourseList
            options={
              courseType === "MBBS Academic"
                ? undefined
                : category === "ssc"
                  ? optionsFor("ssc")
                  : optionsFor("hsc")
            }
            courses={typeCourses}
            phaseOptions={courseType === "MBBS Academic" ? COURSE_PHASE_FILTER_OPTIONS : undefined}
          />
        </section>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-dark-950">
      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <ProgramExplorer courses={courses} />
      </section>
    </main>
  );
}

export default function CoursesView({
  courses,
  sscFilterOptions,
  hscFilterOptions,
}: {
  courses: Course[];
  sscFilterOptions?: BatchFilterOption[];
  hscFilterOptions?: BatchFilterOption[];
}) {
  return (
    <Suspense
      fallback={
        <main className="flex-1 bg-dark-950">
          <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
            <ProgramExplorer courses={courses} />
          </section>
        </main>
      }
    >
      <CoursesViewInner
        courses={courses}
        sscFilterOptions={sscFilterOptions}
        hscFilterOptions={hscFilterOptions}
      />
    </Suspense>
  );
}

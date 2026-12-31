"use client";

import { useState } from "react";
import FreeExamExplorer from "@/components/FreeExamExplorer";
import EnrolledExamCourseSelection from "@/components/EnrolledExamCourseSelection";
import type { PublicExam } from "@/lib/public-exams";

type LandingTab = "free" | "enrolled";

const tabButtonClass = (active: boolean) =>
  `rounded-xl px-4 py-2.5 text-xs font-extrabold uppercase tracking-wide touch-manipulation select-none transform-gpu transition-colors duration-75 ease-out active:scale-[0.97] sm:text-sm ${
    active
      ? "bg-ink text-dark-950 shadow"
      : "text-neutral-300 hover:bg-ink/5 hover:text-heading"
  }`;

/**
 * Main Website Exams navigation — two-segment structure:
 * "Free Exams" (default) directly shows Live Free Exam cards with the
 * All / MBBS Academic / Medical Admission filter bar;
 * "Courses Exams" hosts the existing enrolled-course exam flow unchanged.
 */
export default function ExamLandingTabs({
  initialMbbsExams,
  initialMedicalExams,
  serverNowMs = 0,
  initialTab = "free",
}: {
  initialMbbsExams?: PublicExam[];
  initialMedicalExams?: PublicExam[];
  serverNowMs?: number;
  initialTab?: LandingTab;
}) {
  const [tab, setTab] = useState<LandingTab>(initialTab);

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
        {/* Two full-width segments — same premium segmented-control design as
            the Live Exam / Practice Exam filter. */}
        <div
          role="tablist"
          aria-label="Exam navigation"
          className="grid grid-cols-2 gap-1 rounded-2xl border border-ink/10 bg-dark-900 p-1.5 shadow-sm"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "free"}
            onClick={() => setTab("free")}
            className={tabButtonClass(tab === "free")}
          >
            Free Exams
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "enrolled"}
            onClick={() => setTab("enrolled")}
            className={tabButtonClass(tab === "enrolled")}
          >
            Courses Exams
          </button>
        </div>
      </section>

      {tab === "free" ? (
        <div role="tabpanel" aria-label="Free Exams">
          <FreeExamExplorer
            initialMbbsExams={initialMbbsExams ?? []}
            initialMedicalExams={initialMedicalExams ?? []}
            serverNowMs={serverNowMs}
          />
        </div>
      ) : (
        <div role="tabpanel" aria-label="Courses Exams">
          <EnrolledExamCourseSelection embedded />
        </div>
      )}
    </>
  );
}

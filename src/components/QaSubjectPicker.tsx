"use client";

import type { QaSubject } from "@/lib/qa";
import QaSubjectIcon from "@/components/QaSubjectIcon";

export type SubjectStats = {
  total: number | null;
  answered: number | null;
};

export default function QaSubjectPicker({
  subjects,
  stats,
  onSelect,
}: {
  subjects: QaSubject[];
  stats: Record<string, SubjectStats>;
  onSelect: (subjectId: string) => void;
}) {
  return (
    <div>
      <div className="grid grid-cols-1 gap-3 sm:gap-4">
        {subjects.map((subject) => {
          const subjectStats = stats[subject.id];
          return (
            <div
              key={subject.id}
              className="group flex min-w-0 flex-col rounded-2xl border border-ink/10 bg-dark-900 p-4 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary-500/40 hover:shadow-lg hover:shadow-primary-900/10 sm:p-5"
            >
              <div className="flex min-w-0 items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-primary-800 text-white shadow-md shadow-primary-900/20 transition group-hover:shadow-primary-800/50">
                    <QaSubjectIcon name={subject.name} icon={subject.icon} className="h-6 w-6" />
                  </span>

                  <h3 className="mt-3 truncate font-bold text-heading transition group-hover:text-primary-400">
                    {subject.name}
                  </h3>
                </div>

                <div className="w-36 shrink-0 space-y-2 sm:w-44">
                  <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-ink/10 bg-ink/5 px-3 py-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                      Total Questions
                    </span>
                    <span className="shrink-0 text-sm font-bold text-heading">
                      {subjectStats?.total ?? "—"}
                    </span>
                  </div>
                  <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-ink/10 bg-ink/5 px-3 py-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                      Answered
                    </span>
                    <span className="shrink-0 text-sm font-bold text-emerald-400">
                      {subjectStats?.answered ?? "—"}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelect(subject.id)}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-primary-900/30 transition hover:bg-primary-700 active:scale-[0.98]"
              >
                View Questions
                <span aria-hidden="true">→</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

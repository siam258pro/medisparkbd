"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ExamCard from "@/components/ExamCard";
import { useAuth } from "@/lib/auth-context";
import { useVisibleInterval } from "@/lib/use-visible-interval";
import {
  getCachedCompletedExamIds,
  cacheCompletedExamIds,
} from "@/lib/offline-exam-cache";
import { isLiveFreeExam } from "@/lib/public-exam-structure";
import type { PublicExam } from "@/lib/public-exams";

const FILTERS = ["All", "MBBS Academic", "Medical Admission"] as const;
type FreeExamFilter = (typeof FILTERS)[number];

export default function FreeExamExplorer({
  initialMbbsExams,
  initialMedicalExams,
  serverNowMs,
}: {
  initialMbbsExams: PublicExam[];
  initialMedicalExams: PublicExam[];
  serverNowMs: number;
}) {
  const [mbbsExams, setMbbsExams] = useState<PublicExam[]>(initialMbbsExams);
  const [medicalExams, setMedicalExams] = useState<PublicExam[]>(initialMedicalExams);
  const [activeFilter, setActiveFilter] = useState<FreeExamFilter>("All");
  const [nowMs, setNowMs] = useState(serverNowMs);
  const { user } = useAuth();
  const [completedSet, setCompletedSet] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    const loadCategory = async (key: string): Promise<PublicExam[] | null> => {
      try {
        const res = await fetch(
          `/api/public-exams/list?category=${encodeURIComponent(key)}`,
          { cache: "no-store" },
        );
        if (res.status === 404) return [];
        if (!res.ok) return null;
        const data = (await res.json()) as { exams?: PublicExam[] };
        return Array.isArray(data.exams) ? data.exams : null;
      } catch {
        return null;
      }
    };

    const [mbbs, medical] = await Promise.all([
      loadCategory("mbbs-academic"),
      loadCategory("medical-admission"),
    ]);
    if (mbbs) setMbbsExams(mbbs);
    if (medical) setMedicalExams(medical);
    setNowMs(Date.now());
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void load(), 0);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(initialLoad);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  useVisibleInterval(load, 60_000);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  // Preserve the existing completed-attempt card behavior.
  useEffect(() => {
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCompletedSet(new Set());
      return;
    }
    let cancelled = false;
    (async () => {
      const cached = getCachedCompletedExamIds(user.uid);
      if (!cancelled && Array.isArray(cached)) {
        setCompletedSet(new Set(cached));
      }
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/exams/completed-public", {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json().catch(() => null)) as {
          completed?: string[];
        } | null;
        if (!cancelled && Array.isArray(data?.completed)) {
          cacheCompletedExamIds(user.uid, data.completed);
          setCompletedSet(new Set(data.completed));
        }
      } catch {
        // Network error: keep cached data if any.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const liveMbbs = useMemo(
    () => mbbsExams.filter((exam) => isLiveFreeExam(exam, nowMs)),
    [mbbsExams, nowMs],
  );
  const liveMedical = useMemo(
    () => medicalExams.filter((exam) => isLiveFreeExam(exam, nowMs)),
    [medicalExams, nowMs],
  );
  const visibleExams =
    activeFilter === "All"
      ? [...liveMbbs, ...liveMedical]
      : activeFilter === "MBBS Academic"
        ? liveMbbs
        : liveMedical;

  return (
    <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:overflow-visible sm:px-0">
        <div
          role="group"
          aria-label="Filter free exams by program"
          className="flex flex-nowrap gap-2.5 sm:flex-wrap"
        >
          {FILTERS.map((option) => {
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

      {visibleExams.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-ink/15 bg-dark-900/60 p-10 text-center">
          <p className="font-semibold text-heading">No live exams available right now</p>
          <p className="mt-1 text-sm text-neutral-400">
            Live exams will appear here automatically once published.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleExams.map((exam) => (
            <ExamCard
              key={exam.id}
              exam={exam}
              hasCompleted={completedSet.has(exam.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

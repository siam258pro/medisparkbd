"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { AccessLoading } from "@/components/auth/AccessGuard";
import QaSubjectIcon from "@/components/QaSubjectIcon";
import {
  structureContentTypeLabel,
  type StudentCourseStructure,
} from "@/lib/course-structure-shared";

type Option = StudentCourseStructure["options"][number];
type LoadState = "loading" | "ready" | "error" | "forbidden";

function contentOptionIcon(option: Option): string {
  switch (option.contentType) {
    case "exam":
      return "📝";
    case "pdf":
    case "notes":
      return "📄";
    case "video":
    case "recorded_class":
    case "live_class":
      return "🎬";
    default:
      return "📚";
  }
}

export default function DynamicCourseContent({ slug }: { slug: string }) {
  const { user, authLoading } = useAuth();
  const router = useRouter();
  const [structure, setStructure] = useState<StudentCourseStructure | null>(null);
  const [courseName, setCourseName] = useState<string>("Course Content");
  const [state, setState] = useState<LoadState>("loading");
  const [path, setPath] = useState<number[]>([]);

  const load = useCallback(async () => {
    if (!user) return;
    setState("loading");
    try {
      const token = await user.getIdToken();
      const headers = { Authorization: `Bearer ${token}` };
      const [structureRes, courseRes] = await Promise.all([
        fetch(`/api/my/courses/${encodeURIComponent(slug)}/structure`, {
          headers,
          cache: "no-store",
        }),
        fetch(`/api/my/courses/${encodeURIComponent(slug)}`, {
          headers,
          cache: "no-store",
        }),
      ]);
      if (structureRes.status === 403) {
        setState("forbidden");
        return;
      }
      if (!structureRes.ok) throw new Error("failed");
      const data = (await structureRes.json()) as { structure?: StudentCourseStructure };
      setStructure(data.structure ?? { layers: [], options: [] });
      if (courseRes.ok) {
        const courseData = (await courseRes.json().catch(() => null)) as
          | { course?: { name?: string } }
          | null;
        if (courseData?.course?.name) setCourseName(courseData.course.name);
      }
      setPath([]);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [user, slug]);

  useEffect(() => {
    if (authLoading) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user) void load();
  }, [authLoading, user, load]);

  const layers = structure?.layers ?? [];
  const depth = path.length;

  const currentOptions = (() => {
    let list: Option[] = structure?.options ?? [];
    for (const index of path) {
      const node = list[index];
      if (!node) return [];
      list = node.children;
    }
    return list;
  })();

  const breadcrumb = (() => {
    const trail: Array<{ label: string; path: number[] }> = [];
    let list: Option[] = structure?.options ?? [];
    path.forEach((index, level) => {
      const node = list[index];
      if (!node) return;
      trail.push({ label: node.title, path: path.slice(0, level + 1) });
      list = node.children;
    });
    return trail;
  })();

  if (authLoading || state === "loading") {
    return <AccessLoading label="Loading course content…" />;
  }

  if (state === "forbidden") {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-8 text-center">
          <p className="text-lg font-bold text-amber-300">Enrollment required</p>
          <p className="mt-1 text-sm text-amber-200/70">
            You need an active enrollment in this course to view its content.
          </p>
          <Link
            href="/dashboard/enrolled-courses"
            className="mt-6 inline-flex rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-primary-700"
          >
            Back to Enrolled Courses
          </Link>
        </div>
      </section>
    );
  }

  if (state === "error" || !structure) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-8 text-center">
          <p className="font-bold text-red-300">Could not load course content</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-5 rounded-xl bg-primary-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-primary-700"
          >
            Try Again
          </button>
        </div>
      </section>
    );
  }

  const layer = layers[Math.min(depth, Math.max(0, layers.length - 1))];

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/enrolled-courses"
          className="text-xs font-bold text-neutral-400 transition hover:text-primary-400"
        >
          ← My Enrolled Courses
        </Link>
        <span className="rounded-full border border-primary-500/30 bg-primary-600/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-primary-400">
          {courseName}
        </span>
      </div>

      <nav aria-label="Breadcrumb" className="mt-6 flex flex-wrap items-center gap-2 text-xs font-semibold text-neutral-400">
        <button
          type="button"
          onClick={() => setPath([])}
          className={depth === 0 ? "text-primary-400" : "transition hover:text-heading"}
        >
          {layers[0]?.name || "Course Content"}
        </button>
        {breadcrumb.map((crumb, index) => (
          <span key={`${crumb.label}-${index}`} className="flex items-center gap-2">
            <span aria-hidden>/</span>
            <button
              type="button"
              onClick={() => setPath(crumb.path)}
              className={
                index === breadcrumb.length - 1
                  ? "text-primary-400"
                  : "transition hover:text-heading"
              }
            >
              {crumb.label}
            </button>
          </span>
        ))}
      </nav>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-heading sm:text-3xl">
            {layer?.heading || "Course Content"}
          </h1>
          {layer?.name ? (
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary-400">
              {layer.name}
            </p>
          ) : null}
        </div>
        {depth > 0 ? (
          <button
            type="button"
            onClick={() => setPath(path.slice(0, -1))}
            className="rounded-xl border border-ink/15 bg-ink/5 px-4 py-2 text-xs font-bold text-heading transition hover:border-primary-500/50"
          >
            ← Back
          </button>
        ) : null}
      </div>

      {currentOptions.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/15 bg-dark-900/50 px-6 py-14 text-center">
          <p className="text-sm font-bold text-heading">No content here yet</p>
          <p className="mt-1 text-xs text-neutral-400">
            Your instructor has not added options to this level.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {currentOptions.map((option, index) => {
            const isLayer = option.optionType === "layer";
            const isSubjectCard = depth === 0 && isLayer;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  if (isLayer) {
                    setPath([...path, index]);
                  } else {
                    router.push(
                      `/dashboard/enrolled-courses/${encodeURIComponent(slug)}/structure/${encodeURIComponent(option.id)}`,
                    );
                  }
                }}
                className={
                  isSubjectCard
                    ? "group relative flex h-full min-h-[170px] flex-col items-start rounded-2xl border border-[#f3d7dd] bg-white p-5 text-left shadow-[0_10px_28px_-14px_rgba(200,16,46,0.24)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-primary-300 hover:shadow-[0_18px_38px_-16px_rgba(200,16,46,0.32)] active:translate-y-0 active:scale-[0.98] active:shadow-[0_6px_16px_-10px_rgba(200,16,46,0.26)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
                    : "group flex flex-col items-start rounded-2xl border border-ink/10 bg-dark-900/80 p-5 text-left shadow-lg shadow-black/20 transition duration-300 hover:-translate-y-0.5 hover:border-primary-500/50 hover:shadow-primary-900/25 active:scale-[0.99]"
                }
              >
                <div className="flex w-full items-start justify-between gap-2">
                  {isSubjectCard ? (
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-primary-100 bg-primary-50 text-primary-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition duration-300 group-hover:scale-[1.04] group-hover:border-primary-600 group-hover:bg-primary-600 group-hover:text-white">
                      <QaSubjectIcon name={option.title} className="h-6 w-6" />
                    </span>
                  ) : (
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600/15 text-lg transition group-hover:bg-primary-600">
                      {contentOptionIcon(option)}
                    </span>
                  )}
                  {!isLayer ? (
                    <span className="rounded-full bg-ink/5 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-neutral-400">
                      {structureContentTypeLabel(option.contentType)}
                    </span>
                  ) : null}
                </div>
                <h2
                  className={
                    isSubjectCard
                      ? "mt-4 font-display text-[17px] font-extrabold leading-snug tracking-tight text-[#21191b] transition-colors duration-300 group-hover:text-primary-700 sm:text-lg"
                      : "mt-4 text-base font-bold leading-snug text-heading transition group-hover:text-primary-400"
                  }
                >
                  {option.title}
                </h2>
                {option.description ? (
                  <p
                    className={
                      isSubjectCard
                        ? "mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#7a666a] sm:text-[13px]"
                        : "mt-1 line-clamp-2 text-xs leading-relaxed text-neutral-400"
                    }
                  >
                    {option.description}
                  </p>
                ) : null}
                {isSubjectCard ? (
                  <span className="mt-auto inline-flex items-center gap-2 pt-5 text-[13px] font-bold text-primary-600 transition-colors duration-300 group-hover:text-primary-700">
                    Open
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-primary-200 bg-primary-50 text-primary-600 transition duration-300 group-hover:translate-x-0.5 group-hover:border-primary-600 group-hover:bg-primary-600 group-hover:text-white group-active:scale-90">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="m9 18 6-6-6-6" />
                      </svg>
                    </span>
                  </span>
                ) : (
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-primary-500">
                    {isLayer ? "Open" : "Start Learning"}
                    <span className="transition group-hover:translate-x-0.5">→</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

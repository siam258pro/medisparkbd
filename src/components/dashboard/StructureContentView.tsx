"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { AccessLoading } from "@/components/auth/AccessGuard";
import type { ResolvedOptionContent } from "@/lib/course-structure";

function youtubeEmbed(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    let id = "";
    if (host === "youtu.be") id = parsed.pathname.slice(1);
    else if (host.endsWith("youtube.com")) {
      if (parsed.pathname.startsWith("/embed/") || parsed.pathname.startsWith("/shorts/")) {
        id = parsed.pathname.split("/")[2] ?? "";
      } else {
        id = parsed.searchParams.get("v") ?? "";
      }
    }
    return id ? `https://www.youtube.com/embed/${id}` : null;
  } catch {
    return null;
  }
}

export default function StructureContentView({
  slug,
  optionId,
}: {
  slug: string;
  optionId: string;
}) {
  const { user, authLoading } = useAuth();
  const [content, setContent] = useState<ResolvedOptionContent | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error" | "forbidden" | "missing">("loading");

  const load = useCallback(async () => {
    if (!user) return;
    setState("loading");
    try {
      const token = await user.getIdToken();
      const response = await fetch(
        `/api/my/courses/${encodeURIComponent(slug)}/structure/${encodeURIComponent(optionId)}`,
        { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
      );
      if (response.status === 403) {
        setState("forbidden");
        return;
      }
      if (response.status === 404) {
        setState("missing");
        return;
      }
      if (!response.ok) throw new Error("failed");
      const data = (await response.json()) as { content?: ResolvedOptionContent };
      if (!data.content) {
        setState("missing");
        return;
      }
      setContent(data.content);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [user, slug, optionId]);

  useEffect(() => {
    if (authLoading) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user) void load();
  }, [authLoading, user, load]);

  if (authLoading || state === "loading") {
    return <AccessLoading label="Loading content…" />;
  }

  const backHref = `/dashboard/enrolled-courses/${encodeURIComponent(slug)}`;

  if (state === "forbidden" || state === "missing" || state === "error" || !content) {
    const title =
      state === "forbidden"
        ? "Enrollment required"
        : state === "missing"
          ? "Content not found"
          : "Could not load this content";
    const message =
      state === "forbidden"
        ? "You need an active enrollment in this course to access this content."
        : state === "missing"
          ? "This learning content is unavailable or not published."
          : "Please try again.";
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <div className="rounded-2xl border border-ink/10 bg-dark-900 p-8 text-center">
          <p className="text-lg font-bold text-heading">{title}</p>
          <p className="mt-1 text-sm text-neutral-400">{message}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {state === "error" ? (
              <button
                type="button"
                onClick={() => void load()}
                className="rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-primary-700"
              >
                Try Again
              </button>
            ) : null}
            <Link
              href={backHref}
              className="rounded-xl border border-ink/15 bg-ink/5 px-5 py-2.5 text-sm font-bold text-heading transition hover:border-primary-500/50"
            >
              Back to Course Content
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const embed = content.videoUrl ? youtubeEmbed(content.videoUrl) : null;

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={backHref} className="text-xs font-bold text-neutral-400 transition hover:text-primary-400">
          ← Back to Course Content
        </Link>
        <span className="rounded-full border border-primary-500/30 bg-primary-600/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-primary-400">
          {content.contentTypeLabel}
        </span>
      </div>

      <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-heading sm:text-3xl">
        {content.title}
      </h1>
      {content.description ? (
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-neutral-400">{content.description}</p>
      ) : null}

      <div className="mt-6 overflow-hidden rounded-2xl border border-ink/10 bg-dark-900 p-4 sm:p-5">
        {content.message ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-6 text-center">
            <p className="text-sm font-bold text-amber-300">Content unavailable</p>
            <p className="mt-1 text-xs text-amber-200/70">{content.message}</p>
          </div>
        ) : content.kind === "exam" && content.url ? (
          <div className="rounded-xl border border-ink/10 bg-dark-950 p-6 text-center">
            <p className="text-3xl">📝</p>
            <h2 className="mt-3 text-lg font-extrabold text-heading">{content.title}</h2>
            <p className="mt-1 text-xs text-neutral-400">Open the exam to view rules, time window and start it.</p>
            <Link
              href={content.url}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-primary-900/25 transition hover:bg-primary-700"
            >
              Open Exam →
            </Link>
          </div>
        ) : content.kind === "video" && (content.videoUrl || content.url) ? (
          <div>
            {embed ? (
              <iframe
                src={embed}
                title={content.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="aspect-video w-full rounded-xl border border-ink/10"
              />
            ) : (
              <video
                controls
                src={content.videoUrl || content.url || undefined}
                className="aspect-video w-full rounded-xl border border-ink/10 bg-black"
              />
            )}
            <div className="mt-4 flex flex-wrap gap-3">
              {content.url ? (
                <a
                  href={content.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl border border-ink/15 bg-ink/5 px-4 py-2 text-xs font-bold text-heading transition hover:border-primary-500/50"
                >
                  Open in new tab ↗
                </a>
              ) : null}
              {content.noteUrl ? (
                <a
                  href={content.noteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl border border-ink/15 bg-ink/5 px-4 py-2 text-xs font-bold text-heading transition hover:border-primary-500/50"
                >
                  Class Notes ↗
                </a>
              ) : null}
            </div>
          </div>
        ) : content.kind === "pdf" && content.url ? (
          <div>
            <iframe
              src={content.url}
              title={content.title}
              className="h-[70vh] w-full rounded-xl border border-ink/10 bg-white"
            />
            <a
              href={content.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex rounded-xl border border-ink/15 bg-ink/5 px-4 py-2 text-xs font-bold text-heading transition hover:border-primary-500/50"
            >
              Open PDF in new tab ↗
            </a>
          </div>
        ) : content.url ? (
          <div className="rounded-xl border border-ink/10 bg-dark-950 p-6 text-center">
            <p className="text-3xl">📚</p>
            <p className="mt-3 text-sm font-bold text-heading">{content.title}</p>
            <a
              href={content.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-primary-900/25 transition hover:bg-primary-700"
            >
              Open Resource ↗
            </a>
          </div>
        ) : (
          <p className="p-6 text-center text-sm text-neutral-400">No content attached yet.</p>
        )}
      </div>
    </section>
  );
}

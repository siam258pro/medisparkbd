"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { AccessLoading } from "@/components/auth/AccessGuard";
import { useAdminToast } from "@/components/admin/AdminToastProvider";

type Chapter = { id: string; name: string; classCount?: number };

/** Where each content type's chapter-specific content is managed. */
function contentLink(
  ctype: string,
  chapterId: string,
  slug?: string,
  subject?: string,
  paper?: string,
): { href: string; label: string } {
  if (ctype === "exam" && slug) {
    const qs = new URLSearchParams();
    if (subject) qs.set("subject", subject);
    if (paper) qs.set("paper", paper);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return {
      href: `/admin/course-content-control/course/${encodeURIComponent(slug)}/exam/${encodeURIComponent(chapterId)}${suffix}`,
      label: "Manage Exams",
    };
  }
  if (ctype === "materials") {
    return { href: "/admin/courses/papers", label: "Open Materials" };
  }
  // Class → course → chapter specific (keeps course → section → chapter hierarchy)
  if (ctype === "class" && slug) {
    const qs = new URLSearchParams();
    if (subject) qs.set("subject", subject);
    if (paper) qs.set("paper", paper);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return {
      href: `/admin/course-content-control/course/${encodeURIComponent(slug)}/class/${encodeURIComponent(chapterId)}${suffix}`,
      label: "Manage Classes",
    };
  }
  return {
    href: `/admin/courses/classes?chapter=${encodeURIComponent(chapterId)}`,
    label: "Open Classes",
  };
}

/** Level 4 — chapter list of one content type, with [Edit] [+ Add Chapter]. */
export default function TypeChaptersPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; ctype: string }>;
  searchParams: Promise<{ subject?: string; paper?: string }>;
}) {
  const { slug, ctype } = use(params);
  const sp = use(searchParams);

  const toast = useAdminToast();
  const { user, authLoading } = useAuth();
  const [chapters, setChapters] = useState<Chapter[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [movingId, setMovingId] = useState<string | null>(null);

  async function headers() {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${await user!.getIdToken()}`,
    };
  }

  const qs = new URLSearchParams({ course: slug, ctype });
  if (sp.subject) qs.set("subject", sp.subject);
  if (sp.paper) qs.set("paper", sp.paper);

  const load = useCallback(async () => {
    if (!user) return;
    const res = await fetch(`/api/admin/content-control?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${await user.getIdToken()}` },
      cache: "no-store",
    });
    const data = (await res.json()) as { chapters?: Chapter[] };
    setChapters(Array.isArray(data.chapters) ? data.chapters : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, slug, ctype, sp.subject, sp.paper]);

  useEffect(() => {
    if (authLoading || !user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [authLoading, user, load]);

  async function post(body: Record<string, unknown>, success: string) {
    const res = await fetch("/api/admin/content-control", {
      method: "POST",
      headers: await headers(),
      body: JSON.stringify({
        courseSlug: slug,
        ctype,
        ...(sp.subject ? { subjectId: sp.subject } : {}),
        ...(sp.paper ? { paperId: sp.paper } : {}),
        ...body,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast.showToast("error", data.error ?? "Action failed.");
      return false;
    }
    toast.showToast("success", success);
    await load();
    return true;
  }

  /** Manual order control — persists sort_order so refresh + website keep it. */
  async function move(id: string, direction: "up" | "down") {
    setMovingId(id);
    try {
      const res = await fetch("/api/admin/content-control", {
        method: "POST",
        headers: await headers(),
        body: JSON.stringify({
          courseSlug: slug,
          ctype,
          ...(sp.subject ? { subjectId: sp.subject } : {}),
          ...(sp.paper ? { paperId: sp.paper } : {}),
          action: "move-chapter",
          id,
          direction,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.showToast("error", data.error ?? "Reorder failed.");
        return;
      }
      await load();
    } finally {
      setMovingId(null);
    }
  }

  if (authLoading || !user || chapters === null)
    return <AccessLoading label="Loading chapters…" />;

  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="mt-3 break-words text-2xl font-extrabold capitalize text-[#111113] admin-dark:text-white">
        {ctype} — Chapters
      </h1>
      <p className="mt-1 text-xs text-slate-500 admin-dark:text-slate-400">
        Chapters belong only to this course{sp.paper ? " + paper" : ""}{sp.subject ? " + subject" : ""} scope.
      </p>

      {chapters.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-ink/15 px-4 py-8 text-center text-sm text-slate-500 admin-dark:text-slate-400">
          No chapters yet. Use “+ Add Chapter” below.
        </p>
      ) : (
        <ul className="mt-6 space-y-2">
          {chapters.map((chapter, index) => (
            <li key={chapter.id} className="rounded-xl border border-[#eaeaea] bg-white shadow-sm shadow-[#111113]/5 admin-dark:border-[#2a2a2f] admin-dark:bg-[#141416] p-4">
              {editId === chapter.id ? (
                <div className="flex flex-wrap gap-2">
                  <input value={editName} onChange={(e) => setEditName(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-primary-500/40 bg-[#fafafa] admin-dark:bg-[#17171a] px-3 py-2 text-sm text-[#111113] outline-none admin-dark:text-white" />
                  <button type="button"
                    onClick={async () => {
                      if (await post({ action: "rename-chapter", id: chapter.id, name: editName }, "Chapter updated.")) setEditId(null);
                    }}
                    className="rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-bold text-white">Save</button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <span className="flex-1 min-w-0 break-words text-sm font-bold text-[#111113] admin-dark:text-white">{chapter.name}</span>
                  {typeof chapter.classCount === "number" && (
                    <span className="text-[11px] text-slate-500 admin-dark:text-slate-400">{chapter.classCount} classes</span>
                  )}
                  {/* Manual order — ↑ Up / ↓ Down, persisted to the database */}
                  <span className="inline-flex items-center gap-1" role="group" aria-label={`Reorder ${chapter.name}`}>
                    <button type="button"
                      disabled={index === 0 || movingId !== null}
                      onClick={() => void move(chapter.id, "up")}
                      title="Move Up"
                      aria-label={`Move ${chapter.name} up`}
                      className="rounded-lg border border-ink/15 px-2 py-1.5 text-xs font-black text-[#111113] admin-dark:text-white disabled:cursor-not-allowed disabled:opacity-30">↑</button>
                    <button type="button"
                      disabled={index === chapters.length - 1 || movingId !== null}
                      onClick={() => void move(chapter.id, "down")}
                      title="Move Down"
                      aria-label={`Move ${chapter.name} down`}
                      className="rounded-lg border border-ink/15 px-2 py-1.5 text-xs font-black text-[#111113] admin-dark:text-white disabled:cursor-not-allowed disabled:opacity-30">↓</button>
                  </span>
                  {(() => {
                    const link = contentLink(ctype, chapter.id, slug, sp.subject, sp.paper);
                    return (
                      <Link
                        href={link.href}
                        className="rounded-lg border border-ink/15 bg-ink/5 px-3 py-1.5 text-[11px] font-bold text-[#111113] hover:border-[#f4a3ae] admin-dark:text-white"
                      >
                        {link.label}
                      </Link>
                    );
                  })()}
                  <button type="button"
                    onClick={() => { setEditId(chapter.id); setEditName(chapter.name); }}
                    className="rounded-lg border border-ink/15 px-3 py-1.5 text-xs font-bold text-[#111113] admin-dark:text-white">Edit</button>
                  <button type="button"
                    onClick={async () => {
                      if (window.confirm(`Remove "${chapter.name}"?`)) await post({ action: "delete-chapter", id: chapter.id }, "Chapter removed.");
                    }}
                    className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-1.5 text-xs font-bold text-red-600 admin-dark:text-red-400">Remove</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" onClick={() => setAdding((v) => !v)}
          className="rounded-xl bg-primary-600 px-4 py-2 text-xs font-bold text-white hover:bg-primary-700">
          [ + Add Chapter ]
        </button>
        <button type="button" onClick={() => setEditId("__list__")}
          className="rounded-xl border border-ink/15 bg-ink/5 px-4 py-2 text-xs font-bold text-[#111113] hover:border-[#f4a3ae] admin-dark:text-white">
          [ Edit ]
        </button>
      </div>
      {adding && (
        <div className="mt-3 flex flex-wrap gap-2">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Chapter 13"
            className="min-w-0 flex-1 rounded-xl border border-primary-500/40 bg-[#fafafa] admin-dark:bg-[#17171a] px-3.5 py-2.5 text-sm text-[#111113] outline-none admin-dark:text-white" />
          <button type="button"
            onClick={async () => {
              if (!newName.trim()) return;
              if (await post({ action: "add-chapter", name: newName.trim() }, "Chapter added.")) {
                setNewName(""); setAdding(false);
              }
            }}
            className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700">Save</button>
          <button type="button" onClick={() => setAdding(false)}
            className="rounded-xl border border-ink/15 px-4 py-2.5 text-xs font-bold text-[#111113] admin-dark:text-white">Cancel</button>
        </div>
      )}
      {editId === "__list__" && (
        <p className="mt-3 text-xs text-slate-500 admin-dark:text-slate-400">
          Press Edit on any chapter above to rename it.
          <button type="button" onClick={() => setEditId(null)} className="ml-2 font-bold underline">Close</button>
        </p>
      )}
    </section>
  );
}

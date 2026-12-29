"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminCenterLoader from "@/components/admin/AdminCenterLoader";
import LayerStructureBuilder, { makeDefaultStructure } from "@/components/admin/LayerStructureBuilder";
import {
  noticeClass,
  useAdminGate,
  buttonPrimaryClass,
  buttonSecondaryClass,
  type Notice,
} from "@/components/admin/admin-ui";
import { AccessLoading, AccessMessage } from "@/components/auth/AccessGuard";
import {
  normalizeCourseStructurePayload,
  type CourseStructureDraft,
} from "@/lib/course-structure-shared";

export default function DynamicStructureManager({ slug }: { slug: string }) {
  const gate = useAdminGate();
  const [structure, setStructure] = useState<CourseStructureDraft>(() => makeDefaultStructure(1));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const load = useCallback(async () => {
    if (!gate.ready) return;
    setLoading(true);
    setNotice(null);
    try {
      const response = await fetch(
        `/api/admin/course-structure?slug=${encodeURIComponent(slug)}`,
        { cache: "no-store", headers: gate.headers },
      );
      const data = (await response.json().catch(() => null)) as {
        structure?: unknown;
        error?: string;
      } | null;
      if (!response.ok) throw new Error(data?.error || "Failed to load course structure.");
      setStructure(normalizeCourseStructurePayload(data?.structure, 1));
    } catch (error) {
      setNotice({
        kind: "error",
        text: error instanceof Error ? error.message : "Failed to load course structure.",
      });
      setStructure(makeDefaultStructure(1));
    } finally {
      setLoading(false);
    }
  }, [gate.ready, gate.headers, slug]);

  useEffect(() => {
    if (!gate.ready) return;
    void Promise.resolve().then(load);
  }, [gate.ready, load]);

  async function handleSave() {
    setSaving(true);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/course-structure", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify({ slug, layers: structure.layers, options: structure.options }),
      });
      const data = (await response.json().catch(() => null)) as {
        structure?: unknown;
        error?: string;
      } | null;
      if (!response.ok) {
        setNotice({ kind: "error", text: data?.error || "Failed to save." });
        return;
      }
      setStructure(normalizeCourseStructurePayload(data?.structure ?? structure, 1));
      setNotice({ kind: "success", text: "Course content structure saved." });
    } catch {
      setNotice({ kind: "error", text: "Failed to save the course structure." });
    } finally {
      setSaving(false);
    }
  }

  if (!gate.ready) {
    return gate.denied ? (
      <AccessMessage
        title="Administrators only"
        message="Course content management is restricted to authorized administrators."
        actionLabel="Back to Admin Home"
        actionHref="/admin"
      />
    ) : (
      <AccessLoading label="Loading course structure…" />
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-600">
            Admin · Course Content
          </p>
          <h1 className="mt-2 break-words text-2xl font-extrabold capitalize text-[#111113] admin-dark:text-white">
            {decodeURIComponent(slug).replace(/-/g, " ")}
          </h1>
          <p className="mt-1 text-xs text-slate-500 admin-dark:text-slate-400">
            Dynamic Layer-Based Course Structure — configure layers, options, nested child options and learning content.
          </p>
        </div>
        <Link
          href={`/admin/course-content-control/course/${encodeURIComponent(slug)}`}
          className={`${buttonSecondaryClass} text-xs`}
        >
          Course Content Home
        </Link>
      </div>

      {loading ? (
        <AdminCenterLoader label="Loading course structure…" />
      ) : (
        <>
          <LayerStructureBuilder
            value={structure}
            onChange={setStructure}
            disabled={saving}
          />
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className={buttonPrimaryClass}
            >
              {saving ? "Saving…" : "Save Structure"}
            </button>
            <button
              type="button"
              onClick={() => void load()}
              disabled={saving}
              className={buttonSecondaryClass}
            >
              Reload
            </button>
          </div>
        </>
      )}
      {notice && (
        <p role="status" className={`${noticeClass(notice)} mt-4`}>
          {notice.text}
        </p>
      )}
    </section>
  );
}

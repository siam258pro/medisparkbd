"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAdminGate, hasAdminPermission } from "@/components/admin/admin-ui";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { useAdminToast } from "@/components/admin/AdminToastProvider";
import { useOverlayBackClose } from "@/components/navigation/useOverlayBackClose";
import { AccessLoading } from "@/components/auth/AccessGuard";
import {
  ArrowRightIcon,
  BrandAmbassadorIcon,
  CloseIcon,
} from "@/components/admin/icons";
import type { BrandAmbassadorSession } from "@/lib/brand-ambassadors";

export default function BrandAmbassadorSessions() {
  const gate = useAdminGate();
  const toast = useAdminToast();
  const canManage = hasAdminPermission(gate, "manageStudents");

  const [sessions, setSessions] = useState<BrandAmbassadorSession[] | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const [addOpen, setAddOpen] = useState(false);
  const [startYear, setStartYear] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useOverlayBackClose(addOpen, () => setAddOpen(false));

  const load = useCallback(async () => {
    if (!gate.ready) return;
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("/api/admin/brand-ambassadors/sessions", {
        cache: "no-store",
        headers: gate.headers,
      });
      if (!res.ok) throw new Error("failed");
      const data = (await res.json()) as {
        sessions?: BrandAmbassadorSession[];
      };
      setSessions(Array.isArray(data.sessions) ? data.sessions : []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [gate.ready, gate.headers]);

  useEffect(() => {
    if (!gate.ready || !canManage) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [gate.ready, canManage, load, reloadToken]);

  useEffect(() => {
    if (!addOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAddOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [addOpen]);

  const nextSuggestedYear = (() => {
    if (!sessions || sessions.length === 0) return 2031;
    return Math.max(...sessions.map((session) => session.endYear)) + 1;
  })();
  const endYear = Number(startYear) > 0 ? Number(startYear) + 1 : null;

  async function handleCreateSession() {
    const year = Number(startYear);
    if (!Number.isInteger(year) || year < 2000 || year > 2200) {
      setCreateError("Enter a valid start year (e.g. 2031).");
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/admin/brand-ambassadors/sessions", {
        method: "POST",
        headers: { ...gate.headers, "Content-Type": "application/json" },
        body: JSON.stringify({ startYear: year, endYear: year + 1 }),
      });
      const data = (await res.json()) as {
        session?: BrandAmbassadorSession;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setCreateError(data.error ?? "Could not create the session.");
        return;
      }
      toast.showToast("success", `${data.session.name} created.`);
      setAddOpen(false);
      setStartYear("");
      setReloadToken((value) => value + 1);
    } catch {
      setCreateError("Could not create the session. Please try again.");
    } finally {
      setCreating(false);
    }
  }

  if (!gate.ready) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <AdminPageHeader
          title="Brand Ambassador"
          description="Manage session-based brand ambassadors from registered MediSpark users."
        />
        <AccessLoading label="Loading Brand Ambassador…" />
      </section>
    );
  }

  if (!canManage) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <AdminPageHeader
          title="Brand Ambassador"
          description="Manage session-based brand ambassadors from registered MediSpark users."
        />
        <div className="mt-8 rounded-2xl border border-red-500/25 bg-red-500/10 px-5 py-8 text-center">
          <p className="text-sm font-bold text-red-600 admin-dark:text-red-400">
            You do not have permission to manage brand ambassadors.
          </p>
          <p className="mt-1 text-xs text-red-700/70 admin-dark:text-red-300/70">
            This section is limited to authorized admin roles.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <AdminPageHeader
          title="Brand Ambassador"
          description="Choose a session to manage its Brand Ambassadors. Each session keeps its own independent list."
        />
        <button
          type="button"
          onClick={() => {
            setStartYear(String(nextSuggestedYear));
            setCreateError(null);
            setAddOpen(true);
          }}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-primary-900/20 transition hover:bg-primary-700 hover:shadow-lg active:scale-[0.98]"
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            className="h-4 w-4"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          Add Session
        </button>
      </div>

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="h-52 animate-pulse rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)]"
            />
          ))}
        </div>
      ) : error ? (
        <div className="mt-8 rounded-2xl border border-red-500/25 bg-red-500/10 px-6 py-10 text-center">
          <h2 className="text-base font-extrabold text-red-600 admin-dark:text-red-400">
            Could not load sessions
          </h2>
          <p className="mt-1.5 text-sm text-red-700/75 admin-dark:text-red-300/75">
            Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => setReloadToken((value) => value + 1)}
            className="mt-5 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-primary-700 active:scale-[0.98]"
          >
            Retry
          </button>
        </div>
      ) : !sessions || sessions.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[var(--admin-card-border)] bg-[var(--admin-card)] px-6 py-14 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-600/10 text-primary-600">
            <BrandAmbassadorIcon className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-base font-extrabold text-[var(--admin-text)]">
            No sessions yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-[var(--admin-muted)]">
            Create a session to start adding Brand Ambassadors.
          </p>
          <button
            type="button"
            onClick={() => {
              setStartYear(String(nextSuggestedYear));
              setCreateError(null);
              setAddOpen(true);
            }}
            className="mt-5 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-primary-700 active:scale-[0.98]"
          >
            Add Session
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sessions.map((session) => (
            <Link
              key={session.id}
              href={`/admin/brand-ambassador/${encodeURIComponent(session.id)}`}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 shadow-sm shadow-black/[0.03] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-500/40 hover:shadow-md hover:shadow-primary-900/[0.08] sm:p-6"
            >
              <span
                aria-hidden
                className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary-600 via-[#f4a3ae] to-primary-600 opacity-80"
              />
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-600/10 text-primary-600 ring-1 ring-primary-600/15 transition group-hover:bg-primary-600 group-hover:text-white group-hover:ring-primary-600">
                  <BrandAmbassadorIcon className="h-6 w-6" />
                </span>
                <span className="inline-flex items-center rounded-full border border-primary-200 bg-primary-50 px-2.5 py-0.5 text-[11px] font-semibold text-primary-700 admin-dark:border-primary-500/25 admin-dark:bg-primary-500/10 admin-dark:text-primary-300">
                  {session.ambassadorCount}{" "}
                  {session.ambassadorCount === 1
                    ? "Ambassador"
                    : "Ambassadors"}
                </span>
              </div>
              <h2 className="mt-4 text-lg font-extrabold tracking-tight text-[var(--admin-text)] transition group-hover:text-primary-600">
                {session.name}
              </h2>
              <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-[var(--admin-muted)]">
                {session.startYear} – {session.endYear}
              </p>
              <div className="mt-5 flex items-center justify-between border-t border-[var(--admin-card-border)] pt-4">
                <span className="text-xs font-semibold text-[var(--admin-muted)]">
                  Manage session ambassadors
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--admin-bg-soft)] text-primary-600 ring-1 ring-[var(--admin-card-border)] transition group-hover:bg-primary-600 group-hover:text-white group-hover:ring-primary-600">
                  <ArrowRightIcon className="h-4 w-4" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {addOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => setAddOpen(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-session-title"
            className="relative w-full max-w-md rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-6 shadow-2xl shadow-black/25 animate-fade-up"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="add-session-title"
                  className="text-lg font-extrabold text-[var(--admin-text)]"
                >
                  Add Session
                </h2>
                <p className="mt-1 text-sm text-[var(--admin-muted)]">
                  Create a new Brand Ambassador session.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setAddOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-muted)] transition hover:bg-[var(--admin-bg-soft)] hover:text-[var(--admin-text)]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <label className="mt-5 block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-widest text-[var(--admin-muted)]">
                Start Year
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={2000}
                max={2200}
                value={startYear}
                onChange={(event) => {
                  setStartYear(event.target.value);
                  setCreateError(null);
                }}
                className="w-full rounded-xl border border-[var(--admin-input-border)] bg-[var(--admin-input-bg)] px-3.5 py-2.5 text-sm text-[var(--admin-text)] outline-none transition placeholder:text-neutral-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15"
                placeholder="2031"
              />
            </label>
            <p className="mt-2 text-xs font-semibold text-[var(--admin-muted)]">
              {endYear
                ? `Session will be created as “Session ${Number(startYear)}–${endYear}”.`
                : "Enter the starting year of the session."}
            </p>

            {createError && (
              <p className="mt-3 rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-600 admin-dark:text-red-400">
                {createError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-bg-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--admin-text)] transition hover:border-primary-500/40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateSession}
                disabled={creating}
                className="rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-primary-900/20 transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {creating ? "Creating…" : "Create Session"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

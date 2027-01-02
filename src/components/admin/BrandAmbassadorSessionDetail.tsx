"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAdminGate, hasAdminPermission } from "@/components/admin/admin-ui";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminConfirmDialog from "@/components/admin/AdminConfirmDialog";
import { useAdminToast } from "@/components/admin/AdminToastProvider";
import { useOverlayBackClose } from "@/components/navigation/useOverlayBackClose";
import { AccessLoading } from "@/components/auth/AccessGuard";
import {
  BrandAmbassadorIcon,
  CloseIcon,
  SearchIcon,
  StudentsIcon,
} from "@/components/admin/icons";
import type {
  BrandAmbassador,
  BrandAmbassadorSession,
} from "@/lib/brand-ambassadors";
import type { AdminStudent } from "@/lib/students-admin";

function formatDateTime(value: number | null): string {
  if (!value) return "Not available";
  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function displayValue(value: string | null | undefined): string {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : "Not provided";
}

function dashValue(value: string | null | undefined): string {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : "—";
}

function UserAvatar({
  name,
  src,
  size = "md",
}: {
  name: string;
  src?: string | null;
  size?: "sm" | "md";
}) {
  const dimension = size === "sm" ? "h-9 w-9" : "h-11 w-11";
  return (
    <span
      className={`relative flex ${dimension} shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--admin-bg-soft)] text-sm font-extrabold text-[var(--admin-muted)] ring-1 ring-[var(--admin-card-border)]`}
    >
      {src ? (
        <Image
          src={src}
          alt={name || "Registered user"}
          fill
          unoptimized
          className="object-cover"
        />
      ) : (
        (name || "?").charAt(0).toUpperCase()
      )}
    </span>
  );
}

function InfoRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-bg-soft)] px-3.5 py-2.5">
      <dt className="text-[10px] font-bold uppercase tracking-widest text-[var(--admin-muted)]">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm font-semibold text-[var(--admin-text)]">
        {children}
      </dd>
    </div>
  );
}

export default function BrandAmbassadorSessionDetail({
  sessionId,
}: {
  sessionId: string;
}) {
  const gate = useAdminGate();
  const toast = useAdminToast();
  const canManage = hasAdminPermission(gate, "manageStudents");

  const [session, setSession] = useState<BrandAmbassadorSession | null>(null);
  const [ambassadors, setAmbassadors] = useState<BrandAmbassador[] | null>(
    null,
  );
  const [memberUids, setMemberUids] = useState<Set<string>>(new Set());
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [addOpen, setAddOpen] = useState(false);
  const [candidateSearch, setCandidateSearch] = useState("");
  const [debouncedCandidateSearch, setDebouncedCandidateSearch] = useState("");
  const [candidates, setCandidates] = useState<AdminStudent[] | null>(null);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [candidatesError, setCandidatesError] = useState(false);
  const [candidatesReloadToken, setCandidatesReloadToken] = useState(0);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [detailTarget, setDetailTarget] = useState<BrandAmbassador | null>(
    null,
  );
  const [removeTarget, setRemoveTarget] = useState<BrandAmbassador | null>(
    null,
  );
  const [removing, setRemoving] = useState(false);

  useOverlayBackClose(addOpen, () => setAddOpen(false));
  useOverlayBackClose(!!detailTarget, () => setDetailTarget(null));

  // Debounce the session-list search.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Debounce the registered-user search inside the Add dialog.
  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedCandidateSearch(candidateSearch),
      300,
    );
    return () => clearTimeout(timer);
  }, [candidateSearch]);

  const loadSession = useCallback(async () => {
    if (!gate.ready) return;
    setLoading(true);
    setError(false);
    setNotFound(false);
    try {
      const params = new URLSearchParams({ sessionId });
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      const res = await fetch(
        `/api/admin/brand-ambassadors/ambassadors?${params.toString()}`,
        { cache: "no-store", headers: gate.headers },
      );
      if (res.status === 404) {
        setNotFound(true);
        setSession(null);
        setAmbassadors(null);
        return;
      }
      if (!res.ok) throw new Error("failed");
      const data = (await res.json()) as {
        session?: BrandAmbassadorSession;
        total?: number;
        ambassadors?: BrandAmbassador[];
        memberUids?: string[];
      };
      if (!data.session) throw new Error("failed");
      setSession(data.session);
      setTotal(Number(data.total ?? 0));
      setAmbassadors(Array.isArray(data.ambassadors) ? data.ambassadors : []);
      setMemberUids(new Set(Array.isArray(data.memberUids) ? data.memberUids : []));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [gate.ready, gate.headers, sessionId, debouncedSearch]);

  useEffect(() => {
    if (!gate.ready || !canManage) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadSession();
  }, [gate.ready, canManage, loadSession, reloadToken]);

  const loadCandidates = useCallback(async () => {
    if (!gate.ready) return;
    setCandidatesLoading(true);
    setCandidatesError(false);
    try {
      const params = new URLSearchParams({ status: "all" });
      if (debouncedCandidateSearch.trim()) {
        params.set("search", debouncedCandidateSearch.trim());
      }
      const res = await fetch(`/api/admin/students?${params.toString()}`, {
        cache: "no-store",
        headers: gate.headers,
      });
      if (!res.ok) throw new Error("failed");
      const data = (await res.json()) as { students?: AdminStudent[] };
      setCandidates(Array.isArray(data.students) ? data.students : []);
    } catch {
      setCandidatesError(true);
    } finally {
      setCandidatesLoading(false);
    }
  }, [gate.ready, gate.headers, debouncedCandidateSearch]);

  useEffect(() => {
    if (!addOpen || !gate.ready || !canManage) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadCandidates();
  }, [addOpen, gate.ready, canManage, loadCandidates, candidatesReloadToken]);

  // Escape closes modal dialogs.
  useEffect(() => {
    if (!addOpen && !detailTarget) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (addOpen) setAddOpen(false);
        if (detailTarget) setDetailTarget(null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [addOpen, detailTarget]);

  function openAddDialog() {
    setSelectedUid(null);
    setAddError(null);
    setCandidateSearch("");
    setDebouncedCandidateSearch("");
    setAddOpen(true);
  }

  const selectedCandidate = useMemo(
    () => candidates?.find((candidate) => candidate.uid === selectedUid) ?? null,
    [candidates, selectedUid],
  );

  async function handleAdd() {
    if (!selectedUid) return;
    setAdding(true);
    setAddError(null);
    try {
      const res = await fetch("/api/admin/brand-ambassadors/ambassadors", {
        method: "POST",
        headers: { ...gate.headers, "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, uid: selectedUid }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setAddError(data.error ?? "Could not add this Brand Ambassador.");
        return;
      }
      toast.showToast(
        "success",
        data.message ?? "Brand Ambassador added to this session.",
      );
      setMemberUids((prev) => new Set(prev).add(selectedUid));
      setAddOpen(false);
      setSelectedUid(null);
      setReloadToken((value) => value + 1);
    } catch {
      setAddError("Could not add this Brand Ambassador. Please try again.");
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      const params = new URLSearchParams({
        sessionId,
        uid: removeTarget.uid,
      });
      const res = await fetch(
        `/api/admin/brand-ambassadors/ambassadors?${params.toString()}`,
        { method: "DELETE", headers: gate.headers },
      );
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        toast.showToast(
          "error",
          data.error ?? "Could not remove this Brand Ambassador.",
        );
        return;
      }
      toast.showToast(
        "success",
        data.message ?? "Brand Ambassador removed from this session.",
      );
      setMemberUids((prev) => {
        const next = new Set(prev);
        next.delete(removeTarget.uid);
        return next;
      });
      if (detailTarget?.uid === removeTarget.uid) setDetailTarget(null);
      setRemoveTarget(null);
      setReloadToken((value) => value + 1);
    } catch {
      toast.showToast(
        "error",
        "Could not remove this Brand Ambassador. Please try again.",
      );
    } finally {
      setRemoving(false);
    }
  }

  if (!gate.ready) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <AccessLoading label="Loading session…" />
      </section>
    );
  }

  if (!canManage) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <AdminPageHeader
          title="Brand Ambassador"
          description="Session ambassadors"
        />
        <div className="mt-8 rounded-2xl border border-red-500/25 bg-red-500/10 px-5 py-8 text-center">
          <p className="text-sm font-bold text-red-600 admin-dark:text-red-400">
            You do not have permission to manage brand ambassadors.
          </p>
        </div>
      </section>
    );
  }

  if (notFound) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <AdminPageHeader title="Session not found" />
        <div className="mt-8 rounded-2xl border border-dashed border-[var(--admin-card-border)] bg-[var(--admin-card)] px-6 py-14 text-center">
          <p className="text-sm font-semibold text-[var(--admin-muted)]">
            This Brand Ambassador session does not exist or was removed.
          </p>
          <Link
            href="/admin/brand-ambassador"
            className="mt-5 inline-flex rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-primary-700"
          >
            Back to Sessions
          </Link>
        </div>
      </section>
    );
  }

  const initialLoading = loading && !session;
  const pageError = error && !session;
  const list = ambassadors ?? [];
  const hasSearch = debouncedSearch.trim().length > 0;

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <Link
        href="/admin/brand-ambassador"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--admin-muted)] transition hover:text-primary-600"
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-3.5 w-3.5"
        >
          <path d="M15 18l-6-6 6-6" />
        </svg>
        All Sessions
      </Link>

      {initialLoading ? (
        <div className="mt-6 space-y-4">
          <div className="h-24 animate-pulse rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)]" />
          <div className="h-64 animate-pulse rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)]" />
        </div>
      ) : pageError ? (
        <div className="mt-6 rounded-2xl border border-red-500/25 bg-red-500/10 px-6 py-10 text-center">
          <h2 className="text-base font-extrabold text-red-600 admin-dark:text-red-400">
            Could not load this session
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
      ) : session ? (
        <>
          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-600 text-white shadow-lg shadow-primary-900/20">
                  <BrandAmbassadorIcon className="h-6 w-6" />
                </span>
                <h1 className="truncate text-2xl font-extrabold tracking-tight text-[var(--admin-text)] sm:text-3xl">
                  {session.name}
                </h1>
              </div>
              <p className="mt-2 text-sm text-[var(--admin-muted)]">
                {session.startYear} – {session.endYear} ·{" "}
                <span className="font-semibold text-[var(--admin-text)]">
                  {total} {total === 1 ? "Brand Ambassador" : "Brand Ambassadors"}
                </span>{" "}
                in this session
              </p>
            </div>
            <button
              type="button"
                onClick={openAddDialog}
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
              Add Brand Ambassador
            </button>
          </div>

          {error && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3">
              <p className="text-xs font-semibold text-red-600 admin-dark:text-red-400">
                Could not refresh the list. Showing the last loaded data.
              </p>
              <button
                type="button"
                onClick={() => setReloadToken((value) => value + 1)}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red-700"
              >
                Retry
              </button>
            </div>
          )}

          <div className="mt-6">
            <label className="relative block">
              <span className="sr-only">Search ambassadors</span>
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary-600" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name, institution, phone, or email…"
                className="w-full rounded-xl border border-[var(--admin-input-border)] bg-[var(--admin-input-bg)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--admin-text)] outline-none transition placeholder:text-neutral-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15"
              />
            </label>
          </div>

          <div className="mt-5">
            {list.length === 0 ? (
              hasSearch ? (
                <div className="rounded-2xl border border-dashed border-[var(--admin-card-border)] bg-[var(--admin-card)] px-6 py-14 text-center">
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--admin-bg-soft)] text-[var(--admin-muted)]">
                    <SearchIcon className="h-6 w-6" />
                  </span>
                  <h2 className="mt-4 text-base font-extrabold text-[var(--admin-text)]">
                    No ambassadors match your search
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-sm text-sm text-[var(--admin-muted)]">
                    Try a different name, phone number, or email address.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="mt-5 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-bg-soft)] px-4 py-2 text-xs font-bold text-[var(--admin-text)] transition hover:border-primary-500/40"
                  >
                    Clear Search
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[var(--admin-card-border)] bg-[var(--admin-card)] px-6 py-14 text-center">
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-600/10 text-primary-600">
                    <BrandAmbassadorIcon className="h-7 w-7" />
                  </span>
                  <h2 className="mt-4 text-base font-extrabold text-[var(--admin-text)]">
                    No Brand Ambassadors in this session yet
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-sm text-sm text-[var(--admin-muted)]">
                    Add registered MediSpark users as Brand Ambassadors for{" "}
                    {session.name}. New members can be added at any time.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAddError(null);
                      setAddOpen(true);
                    }}
                    className="mt-5 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-primary-700 active:scale-[0.98]"
                  >
                    Add Brand Ambassador
                  </button>
                </div>
              )
            ) : (
              <>
                {hasSearch && (
                  <p className="mb-3 text-xs font-semibold text-[var(--admin-muted)]">
                    Showing {list.length} of {total} ambassadors
                  </p>
                )}

                {/* Desktop / tablet table */}
                <div className="hidden overflow-hidden rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] shadow-sm shadow-black/[0.03] md:block">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] text-left text-sm">
                      <thead>
                        <tr className="bg-[var(--admin-bg-soft)] text-[11px] font-bold uppercase tracking-widest text-[var(--admin-muted)]">
                          <th className="px-4 py-3.5">SL</th>
                          <th className="px-4 py-3.5">Name</th>
                          <th className="px-4 py-3.5">Institution</th>
                          <th className="px-4 py-3.5">Gender</th>
                          <th className="px-4 py-3.5">Phone Number</th>
                          <th className="px-4 py-3.5">Email</th>
                          <th className="px-4 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {list.map((ambassador) => (
                          <tr
                            key={ambassador.id}
                            className="border-t border-[var(--admin-card-border)] transition hover:bg-[var(--admin-bg-soft)]/60"
                          >
                            <td className="px-4 py-3.5">
                              <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-primary-600/10 px-2 text-xs font-extrabold text-primary-600">
                                {ambassador.serial}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-3">
                                <UserAvatar
                                  name={ambassador.fullName}
                                  src={ambassador.profilePictureUrl}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <p className="truncate font-bold text-[var(--admin-text)]">
                                    {displayValue(ambassador.fullName)}
                                  </p>
                                  {ambassador.studentId && (
                                    <p className="truncate text-[11px] font-semibold text-[var(--admin-muted)]">
                                      {ambassador.studentId}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-[var(--admin-text)]">
                              {dashValue(ambassador.institution)}
                            </td>
                            <td className="px-4 py-3.5 text-[var(--admin-text)]">
                              {dashValue(ambassador.gender)}
                            </td>
                            <td className="px-4 py-3.5 text-[var(--admin-text)]">
                              {dashValue(ambassador.phoneNumber)}
                            </td>
                            <td className="px-4 py-3.5 text-[var(--admin-text)]">
                              <span className="block max-w-[220px] truncate">
                                {dashValue(ambassador.email)}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setDetailTarget(ambassador)}
                                  className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-bg-soft)] px-3 py-1.5 text-xs font-bold text-[var(--admin-text)] transition hover:border-primary-500/40 hover:text-primary-600"
                                >
                                  View Details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRemoveTarget(ambassador)}
                                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 transition hover:border-red-300 hover:bg-red-100 admin-dark:border-red-500/25 admin-dark:bg-red-500/10 admin-dark:text-red-400 admin-dark:hover:bg-red-500/20"
                                >
                                  Remove
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile cards */}
                <div className="space-y-3 md:hidden">
                  {list.map((ambassador) => (
                    <article
                      key={ambassador.id}
                      className="rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4 shadow-sm shadow-black/[0.03]"
                    >
                      <div className="flex items-start gap-3">
                        <span className="inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg bg-primary-600/10 px-2 text-xs font-extrabold text-primary-600">
                          {ambassador.serial}
                        </span>
                        <UserAvatar
                          name={ambassador.fullName}
                          src={ambassador.profilePictureUrl}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-extrabold text-[var(--admin-text)]">
                            {displayValue(ambassador.fullName)}
                          </p>
                          <p className="truncate text-xs text-[var(--admin-muted)]">
                            {dashValue(ambassador.institution)}
                          </p>
                        </div>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <dt className="font-bold uppercase tracking-widest text-[10px] text-[var(--admin-muted)]">
                            Gender
                          </dt>
                          <dd className="mt-0.5 font-semibold text-[var(--admin-text)]">
                            {dashValue(ambassador.gender)}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-bold uppercase tracking-widest text-[10px] text-[var(--admin-muted)]">
                            Phone
                          </dt>
                          <dd className="mt-0.5 break-all font-semibold text-[var(--admin-text)]">
                            {dashValue(ambassador.phoneNumber)}
                          </dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="font-bold uppercase tracking-widest text-[10px] text-[var(--admin-muted)]">
                            Email
                          </dt>
                          <dd className="mt-0.5 break-all font-semibold text-[var(--admin-text)]">
                            {dashValue(ambassador.email)}
                          </dd>
                        </div>
                      </dl>
                      <div className="mt-3 flex gap-2 border-t border-[var(--admin-card-border)] pt-3">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(ambassador)}
                          className="flex-1 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-bg-soft)] px-3 py-2 text-xs font-bold text-[var(--admin-text)] transition hover:border-primary-500/40"
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => setRemoveTarget(ambassador)}
                          className="flex-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-600 transition hover:bg-red-100 admin-dark:border-red-500/25 admin-dark:bg-red-500/10 admin-dark:text-red-400"
                        >
                          Remove
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      ) : null}

      {/* Add Brand Ambassador dialog */}
      {addOpen && session && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-4">
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => setAddOpen(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-ambassador-title"
            className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] shadow-2xl shadow-black/25 animate-fade-up"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--admin-card-border)] px-5 py-4 sm:px-6">
              <div>
                <h2
                  id="add-ambassador-title"
                  className="text-lg font-extrabold text-[var(--admin-text)]"
                >
                  Add Brand Ambassador
                </h2>
                <p className="mt-1 text-xs text-[var(--admin-muted)]">
                  Select a registered MediSpark user for {session.name}. No
                  re-registration required.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setAddOpen(false)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--admin-muted)] transition hover:bg-[var(--admin-bg-soft)] hover:text-[var(--admin-text)]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="border-b border-[var(--admin-card-border)] px-5 py-3.5 sm:px-6">
              <label className="relative block">
                <span className="sr-only">Search registered users</span>
                <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary-600" />
                <input
                  type="search"
                  value={candidateSearch}
                  onChange={(event) => setCandidateSearch(event.target.value)}
                  placeholder="Search registered users by name, phone number, or email…"
                  className="w-full rounded-xl border border-[var(--admin-input-border)] bg-[var(--admin-input-bg)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--admin-text)] outline-none transition placeholder:text-neutral-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15"
                />
              </label>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              {candidatesLoading && !candidates ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <div
                      key={index}
                      className="h-16 animate-pulse rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-bg-soft)]"
                    />
                  ))}
                </div>
              ) : candidatesError ? (
                <div className="rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-8 text-center">
                  <p className="text-sm font-bold text-red-600 admin-dark:text-red-400">
                    Could not load registered users
                  </p>
                  <button
                    type="button"
                    onClick={() => setCandidatesReloadToken((value) => value + 1)}
                    className="mt-4 rounded-lg bg-primary-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-primary-700"
                  >
                    Retry
                  </button>
                </div>
              ) : !candidates || candidates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--admin-card-border)] px-4 py-10 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--admin-bg-soft)] text-[var(--admin-muted)]">
                    <StudentsIcon className="h-6 w-6" />
                  </span>
                  <p className="mt-3 text-sm font-bold text-[var(--admin-text)]">
                    No registered users found
                  </p>
                  <p className="mt-1 text-xs text-[var(--admin-muted)]">
                    {debouncedCandidateSearch.trim()
                      ? "Try a different name, phone number, or email."
                      : "No registered MediSpark users are available yet."}
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {candidates.map((candidate) => {
                    const already = memberUids.has(candidate.uid);
                    const selected = selectedUid === candidate.uid;
                    return (
                      <li key={candidate.uid}>
                        <button
                          type="button"
                          disabled={already}
                          aria-pressed={selected}
                          onClick={() =>
                            setSelectedUid(selected ? null : candidate.uid)
                          }
                          className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                            already
                              ? "cursor-not-allowed border-[var(--admin-card-border)] bg-[var(--admin-bg-soft)] opacity-70"
                              : selected
                                ? "border-primary-500 bg-primary-500/[0.06] ring-2 ring-primary-500/20"
                                : "border-[var(--admin-card-border)] bg-[var(--admin-card)] hover:border-primary-500/40 hover:bg-[var(--admin-bg-soft)]"
                          }`}
                        >
                          <UserAvatar
                            name={candidate.fullName}
                            src={candidate.profilePictureUrl}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-bold text-[var(--admin-text)]">
                                {displayValue(candidate.fullName)}
                              </span>
                              {candidate.studentId && (
                                <span className="rounded-md bg-[var(--admin-bg-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--admin-muted)] ring-1 ring-[var(--admin-card-border)]">
                                  {candidate.studentId}
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-[var(--admin-muted)]">
                              {dashValue(candidate.institution)}
                              {candidate.gender ? ` · ${candidate.gender}` : ""}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] text-[var(--admin-muted)]">
                              {dashValue(candidate.contactNumber)} ·{" "}
                              {dashValue(candidate.email)}
                            </span>
                            {(candidate.hscBatch || candidate.studentLevel) && (
                              <span className="mt-0.5 block truncate text-[11px] text-[var(--admin-muted)]">
                                {[
                                  candidate.hscBatch
                                    ? `HSC Batch: ${candidate.hscBatch}`
                                    : "",
                                  candidate.studentLevel || "",
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            )}
                          </span>
                          {already ? (
                            <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 admin-dark:border-emerald-500/20 admin-dark:bg-emerald-500/10 admin-dark:text-emerald-400">
                              Already in session
                            </span>
                          ) : (
                            <span
                              aria-hidden
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                                selected
                                  ? "border-primary-600 bg-primary-600 text-white"
                                  : "border-[var(--admin-input-border)]"
                              }`}
                            >
                              {selected && (
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="3"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className="h-3 w-3"
                                >
                                  <path d="M20 6 9 17l-5-5" />
                                </svg>
                              )}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="border-t border-[var(--admin-card-border)] px-5 py-4 sm:px-6">
              {addError && (
                <p className="mb-3 rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-600 admin-dark:text-red-400">
                  {addError}
                </p>
              )}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="min-w-0 truncate text-xs font-semibold text-[var(--admin-muted)]">
                  {selectedCandidate
                    ? `Selected: ${displayValue(selectedCandidate.fullName)}`
                    : "Select a registered user to add."}
                </p>
                <div className="flex shrink-0 justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAddOpen(false)}
                    className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-bg-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--admin-text)] transition hover:border-primary-500/40"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAdd}
                    disabled={!selectedUid || adding}
                    className="rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-primary-900/20 transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {adding ? "Adding…" : "Add to Session"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Details dialog */}
      {detailTarget && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-4">
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => setDetailTarget(null)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ambassador-details-title"
            className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] shadow-2xl shadow-black/25 animate-fade-up"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--admin-card-border)] px-5 py-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <UserAvatar
                  name={detailTarget.fullName}
                  src={detailTarget.profilePictureUrl}
                />
                <div className="min-w-0">
                  <h2
                    id="ambassador-details-title"
                    className="truncate text-lg font-extrabold text-[var(--admin-text)]"
                  >
                    {displayValue(detailTarget.fullName)}
                  </h2>
                  <p className="truncate text-xs text-[var(--admin-muted)]">
                    Serial #{detailTarget.serial} · {session?.name ?? sessionId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setDetailTarget(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--admin-muted)] transition hover:bg-[var(--admin-bg-soft)] hover:text-[var(--admin-text)]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <InfoRow label="Full Name">
                  {displayValue(detailTarget.fullName)}
                </InfoRow>
                <InfoRow label="Student ID">
                  {displayValue(detailTarget.studentId)}
                </InfoRow>
                <InfoRow label="Institution">
                  {displayValue(detailTarget.institution)}
                </InfoRow>
                <InfoRow label="Gender">
                  {displayValue(detailTarget.gender)}
                </InfoRow>
                <InfoRow label="Phone Number">
                  {displayValue(detailTarget.phoneNumber)}
                </InfoRow>
                <InfoRow label="Email Address">
                  {displayValue(detailTarget.email)}
                </InfoRow>
                <InfoRow label="HSC Batch">
                  {displayValue(detailTarget.hscBatch)}
                </InfoRow>
                <InfoRow label="Student Level">
                  {displayValue(detailTarget.studentLevel)}
                </InfoRow>
                <InfoRow label="Facebook Profile">
                  {detailTarget.facebookUrl ? (
                    <a
                      href={detailTarget.facebookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all text-primary-600 underline underline-offset-2"
                    >
                      {detailTarget.facebookUrl}
                    </a>
                  ) : (
                    "Not provided"
                  )}
                </InfoRow>
                <InfoRow label="Added to Session">
                  {formatDateTime(detailTarget.addedAt)}
                </InfoRow>
              </dl>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--admin-card-border)] px-5 py-4 sm:px-6">
              <Link
                href={`/admin/students/details/${encodeURIComponent(detailTarget.uid)}`}
                className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-bg-soft)] px-4 py-2.5 text-xs font-bold text-[var(--admin-text)] transition hover:border-primary-500/40 hover:text-primary-600"
              >
                Open Full Student Profile
              </Link>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setDetailTarget(null)}
                  className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-bg-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--admin-text)] transition hover:border-primary-500/40"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRemoveTarget(detailTarget);
                  }}
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-100 admin-dark:border-red-500/25 admin-dark:bg-red-500/10 admin-dark:text-red-400"
                >
                  Remove from Session
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <AdminConfirmDialog
        open={!!removeTarget}
        title="Remove from this session?"
        message={
          removeTarget
            ? `${displayValue(removeTarget.fullName)} will be removed from ${session?.name ?? "this session"}. Their MediSpark student account and profile will NOT be deleted.`
            : undefined
        }
        confirmLabel={removing ? "Removing…" : "Remove Ambassador"}
        cancelLabel="Cancel"
        danger
        onConfirm={handleRemove}
        onClose={() => {
          if (!removing) setRemoveTarget(null);
        }}
      />
    </section>
  );
}

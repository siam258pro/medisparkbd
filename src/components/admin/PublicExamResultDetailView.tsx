"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AccessLoading, AccessMessage } from "@/components/auth/AccessGuard";
import {
  useAdminGate,
  cardClass,
  inputClass,
  labelClass,
  noticeClass,
  buttonPrimaryClass,
  buttonSecondaryClass,
  type Notice,
} from "@/components/admin/admin-ui";
import type {
  PublicExamResultHeader,
  PublicExamResultRow,
  PublicExamStudentResult,
} from "@/lib/public-exam-results";

type Stats = {
  participants: number;
  completed: number;
  autoSubmitted: number;
  firstTimers: number;
  secondTimers: number;
  highestMark: number | null;
  lowestMark: number | null;
  averageMark: number | null;
  averageTimeSeconds: number | null;
};

function formatClock(seconds: number | null | undefined): string {
  if (seconds == null) return "—";
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

function formatDurationDetailed(seconds: number | null | undefined): string {
  if (seconds == null) return "—";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
}

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

type SortField = "rank" | "marks" | "time";
type TimerFilter = "all" | "first" | "second";
type SubmissionFilter = "all" | "manual" | "auto";

/**
 * Admin → Result Control → Public Exam Result → <examId>.
 * Ranking-first participant list for exactly ONE public exam, with a
 * complete per-student result modal and question-by-question answer sheet.
 * Now includes full per-exam summary (Total Participants, Completed,
 * Auto Submitted, First/Second Timers, Highest/Lowest/Average Marks,
 * Average Time) and a filterable/sortable student table (search/sort by
 * name, ID, rank, marks, time + timer type & submission type filters)
 * matching MASTER PROMPT §§42-43.
 */
export default function PublicExamResultDetailView({
  examId,
}: {
  examId: string;
}) {
  const gate = useAdminGate();
  const [exam, setExam] = useState<PublicExamResultHeader | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [results, setResults] = useState<PublicExamResultRow[] | null>(null);
  const [error, setError] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<SortField>("rank");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [timerFilter, setTimerFilter] = useState<TimerFilter>("all");
  const [submissionFilter, setSubmissionFilter] = useState<SubmissionFilter>("all");
  const [openStudent, setOpenStudent] = useState<string | null>(null);
  const [detail, setDetail] = useState<PublicExamStudentResult | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [editingManualId, setEditingManualId] = useState<number | null>(null);
  const [manualBusy, setManualBusy] = useState(false);
  const [manualNotice, setManualNotice] = useState<Notice | null>(null);
  const [manualForm, setManualForm] = useState({
    studentName: "",
    institution: "",
    rollNumber: "",
    obtainedMarks: "",
    totalMarks: "",
    manualRank: "",
    additionalInfo: "",
  });

  const load = useCallback(async () => {
    setError(false);
    setNotFound(false);
    setResults(null);
    try {
      const response = await fetch(
        `/api/admin/exams/public-results?examId=${encodeURIComponent(examId)}`,
        { cache: "no-store", headers: gate.headers },
      );
      if (response.status === 404) {
        setNotFound(true);
        return;
      }
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      const data = (await response.json()) as {
        exam?: PublicExamResultHeader | null;
        stats?: Stats | null;
        results?: PublicExamResultRow[];
      };
      setExam(data.exam ?? null);
      setStats(data.stats ?? null);
      setResults(data.results ?? []);
    } catch {
      setError(true);
    }
  }, [gate.headers, examId]);

  useEffect(() => {
    if (gate.ready)
      // eslint-disable-next-line react-hooks/set-state-in-effect -- standard admin gate load
      void load();
  }, [gate.ready, load]);

  // Load ONE student's full result (student_id + exam_id scoped).
  const openDetail = useCallback(
    async (studentUid: string) => {
      setOpenStudent(studentUid);
      setDetail(null);
      setDetailError(false);
      setDetailLoading(true);
      try {
        const response = await fetch(
          `/api/admin/exams/public-results?examId=${encodeURIComponent(examId)}&studentUid=${encodeURIComponent(studentUid)}`,
          { cache: "no-store", headers: gate.headers },
        );
        if (!response.ok) throw new Error(`Request failed (${response.status})`);
        const data = (await response.json()) as {
          result?: PublicExamStudentResult;
        };
        setDetail(data.result ?? null);
      } catch {
        setDetailError(true);
      } finally {
        setDetailLoading(false);
      }
    },
    [gate.headers, examId],
  );

  function openAddManual() {
    setEditingManualId(null);
    setManualForm({
      studentName: "",
      institution: "",
      rollNumber: "",
      obtainedMarks: "",
      totalMarks: exam?.totalMarks ? String(exam.totalMarks) : "",
      manualRank: "",
      additionalInfo: "",
    });
    setManualNotice(null);
    setShowManualForm(true);
  }

  function openEditManual(row: PublicExamResultRow) {
    if (!row.manualEntryId) return;
    setEditingManualId(row.manualEntryId);
    setManualForm({
      studentName: row.studentName,
      institution: row.institution ?? "",
      rollNumber: row.studentId ?? "",
      obtainedMarks: String(row.obtained),
      totalMarks: String(row.totalMarks),
      manualRank: row.manualRank != null ? String(row.manualRank) : "",
      additionalInfo: row.additionalInfo ?? "",
    });
    setManualNotice(null);
    setShowManualForm(true);
  }

  async function saveManualEntry(event: React.FormEvent) {
    event.preventDefault();
    if (manualBusy) return;
    setManualBusy(true);
    setManualNotice(null);
    try {
      const payload = {
        ...(editingManualId ? { id: editingManualId } : { examId }),
        studentName: manualForm.studentName.trim(),
        institution: manualForm.institution.trim() || null,
        rollNumber: manualForm.rollNumber.trim() || null,
        obtainedMarks: manualForm.obtainedMarks === "" ? "" : Number(manualForm.obtainedMarks),
        totalMarks: manualForm.totalMarks === "" ? null : Number(manualForm.totalMarks),
        manualRank: manualForm.manualRank === "" ? null : Number(manualForm.manualRank),
        additionalInfo: manualForm.additionalInfo.trim() || null,
      };
      const res = await fetch("/api/admin/manual-ranking", {
        method: editingManualId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setManualNotice({ kind: "error", text: data.error ?? "Failed to save manual student." });
        return;
      }
      setShowManualForm(false);
      setEditingManualId(null);
      setManualNotice({
        kind: "success",
        text: editingManualId
          ? "Manual student updated and ranks recalculated."
          : "Manual student added and ranks recalculated.",
      });
      await load();
    } catch {
      setManualNotice({ kind: "error", text: "Failed to save manual student." });
    } finally {
      setManualBusy(false);
    }
  }

  async function deleteManualEntry(row: PublicExamResultRow) {
    if (!row.manualEntryId || manualBusy) return;
    if (!window.confirm(`Remove "${row.studentName}" from this ranking list?`)) return;
    setManualBusy(true);
    setManualNotice(null);
    try {
      const res = await fetch("/api/admin/manual-ranking", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify({ id: row.manualEntryId }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setManualNotice({ kind: "error", text: data.error ?? "Failed to delete entry." });
        return;
      }
      setManualNotice({ kind: "success", text: `Removed "${row.studentName}" and recalculated ranks.` });
      await load();
    } catch {
      setManualNotice({ kind: "error", text: "Failed to delete entry." });
    } finally {
      setManualBusy(false);
    }
  }

  const visible = useMemo(() => {
    if (!results) return [];
    let filtered = [...results];
    const term = search.trim().toLowerCase();
    if (term) {
      filtered = filtered.filter((row) =>
        [row.studentName, row.studentId, row.email, row.studentUid]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term)),
      );
    }
    if (timerFilter !== "all") {
      filtered = filtered.filter((row) =>
        timerFilter === "first" ? !row.isSecondTimer : row.isSecondTimer,
      );
    }
    if (submissionFilter !== "all") {
      filtered = filtered.filter((row) => row.submissionType === submissionFilter);
    }
    // Sorting — preserves stored ranking order for rank, otherwise sorts by marks/time.
    filtered.sort((a, b) => {
      let cmp = 0;
      if (sortField === "rank") {
        const ra = a.rank ?? 999999;
        const rb = b.rank ?? 999999;
        cmp = ra - rb;
      } else if (sortField === "marks") {
        cmp = a.obtained - b.obtained;
      } else if (sortField === "time") {
        const ta = a.timeTakenSeconds ?? 2147483647;
        const tb = b.timeTakenSeconds ?? 2147483647;
        cmp = ta - tb;
      }
      return sortOrder === "asc" ? cmp : -cmp;
    });
    // For rank asc is natural (1,2,3); for marks desc is more useful — default rank asc.
    return filtered;
  }, [results, search, timerFilter, submissionFilter, sortField, sortOrder]);

  if (!gate.ready) {
    return gate.denied ? (
      <AccessMessage
        title="Administrators only"
        message="Restricted to authorized administrators."
        actionLabel="Back to Admin Home"
        actionHref="/admin"
      />
    ) : (
      <AccessLoading label="Loading exam results…" />
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <nav className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
        <Link href="/admin/result-control" className="transition hover:text-[#1a3a78]">
          Result Control
        </Link>
        <span aria-hidden="true">→</span>
        <Link href="/admin/result-control/public-exam" className="transition hover:text-[#1a3a78]">
          Public Exam Result
        </Link>
        <span aria-hidden="true">→</span>
        <span className="text-[#0b1e3a] admin-dark:text-zinc-100">Details</span>
      </nav>

      {/* Exam-level summary — MASTER PROMPT §42 */}
      {exam && (
        <div className={`${cardClass} mt-4 p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold text-[#0b1e3a] admin-dark:text-white">
                {exam.title}
              </h1>
              {exam.categoryName && (
                <span className="rounded-full bg-primary-600/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-primary-600">
                  {exam.categoryName}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={openAddManual}
              className={buttonPrimaryClass}
            >
              + Add Manual Student
            </button>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs font-semibold text-slate-500 sm:grid-cols-4 lg:grid-cols-4">
            {[
              ["Total Participants", String(stats?.participants ?? 0)],
              ["Completed", String(stats?.completed ?? results?.length ?? 0)],
              ["Auto Submitted", String(stats?.autoSubmitted ?? 0)],
              ["First Timers", String(stats?.firstTimers ?? 0)],
              ["Second Timers", String(stats?.secondTimers ?? 0)],
              ["Highest Marks", stats?.highestMark == null ? "—" : String(stats.highestMark)],
              ["Lowest Marks", stats?.lowestMark == null ? "—" : String(stats.lowestMark)],
              ["Average Marks", stats?.averageMark == null ? "—" : String(stats.averageMark)],
              ["Average Time", stats?.averageTimeSeconds == null ? "—" : formatDurationDetailed(stats.averageTimeSeconds)],
              ["Total Marks", String(exam.totalMarks)],
              ["Exam Date", formatDate(exam.scheduledAt)],
              ["Duration", `${exam.durationMinutes} min`],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-[10px] uppercase tracking-wide">{label}</dt>
                <dd className="text-sm text-[#0b1e3a] admin-dark:text-zinc-200">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {manualNotice && (
        <p role="status" className={`mt-4 ${noticeClass(manualNotice)}`}>
          {manualNotice.text}
        </p>
      )}

      {showManualForm && exam && (
        <form onSubmit={saveManualEntry} className={`${cardClass} mt-4 p-5`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#0b1e3a] admin-dark:text-white">
              {editingManualId ? "Edit Manual Student" : "Add Manual Student to Merit List"}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowManualForm(false);
                setEditingManualId(null);
              }}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 admin-dark:text-slate-400 admin-dark:hover:text-white"
            >
              Close ✕
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500 admin-dark:text-slate-400">
            Adding a student automatically recalculates ranks so lower-scoring entries shift down.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="pub-mr-name">Student Name *</label>
              <input id="pub-mr-name" required className={inputClass} placeholder="e.g. Tanvir Ahmed" value={manualForm.studentName} onChange={(e) => setManualForm({ ...manualForm, studentName: e.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="pub-mr-marks">Obtained Marks *</label>
              <input id="pub-mr-marks" type="number" step="0.01" required className={inputClass} placeholder="e.g. 95.5" value={manualForm.obtainedMarks} onChange={(e) => setManualForm({ ...manualForm, obtainedMarks: e.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="pub-mr-total">Total Marks</label>
              <input id="pub-mr-total" type="number" step="0.01" min="0" className={inputClass} value={manualForm.totalMarks} onChange={(e) => setManualForm({ ...manualForm, totalMarks: e.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="pub-mr-roll">Student ID / Roll (Optional)</label>
              <input id="pub-mr-roll" className={inputClass} placeholder="e.g. MS-1024" value={manualForm.rollNumber} onChange={(e) => setManualForm({ ...manualForm, rollNumber: e.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="pub-mr-inst">Institution / Email (Optional)</label>
              <input id="pub-mr-inst" className={inputClass} placeholder="e.g. Dhaka College" value={manualForm.institution} onChange={(e) => setManualForm({ ...manualForm, institution: e.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="pub-mr-rank">Pin Rank (Optional — auto if blank)</label>
              <input id="pub-mr-rank" type="number" min="1" step="1" className={inputClass} placeholder="Auto by marks" value={manualForm.manualRank} onChange={(e) => setManualForm({ ...manualForm, manualRank: e.target.value })} />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className={labelClass} htmlFor="pub-mr-info">Additional Info (Optional)</label>
              <input id="pub-mr-info" className={inputClass} placeholder="Optional note" value={manualForm.additionalInfo} onChange={(e) => setManualForm({ ...manualForm, additionalInfo: e.target.value })} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" disabled={manualBusy} className={buttonPrimaryClass}>
              {manualBusy ? "Saving…" : editingManualId ? "Update Student" : "Add to Merit List"}
            </button>
            <button type="button" onClick={() => { setShowManualForm(false); setEditingManualId(null); }} className={buttonSecondaryClass}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Filters — MASTER PROMPT §43: search, rank/marks/time sort, timer & submission filters */}
      {results !== null && results.length > 0 && (
        <div className={`${cardClass} mt-4 p-3 sm:p-4`}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">Search</span>
              <input
                id="res-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, student ID or email…"
                className="mt-1 w-full rounded-xl border border-[#dbeafe] bg-white px-3 py-2 text-sm text-[#0b1e3a] shadow-sm shadow-[#0b1e3a]/5 admin-dark:border-[#1e3a65] admin-dark:bg-[#0f2547] admin-dark:text-zinc-100"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">Sort by</span>
              <div className="mt-1 flex gap-2">
                <select
                  value={sortField}
                  onChange={(event) => setSortField(event.target.value as SortField)}
                  className="flex-1 rounded-xl border border-[#dbeafe] bg-white px-2 py-2 text-sm text-[#0b1e3a] admin-dark:border-[#1e3a65] admin-dark:bg-[#0f2547] admin-dark:text-zinc-100"
                >
                  <option value="rank">Rank</option>
                  <option value="marks">Marks</option>
                  <option value="time">Time</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSortOrder((v) => (v === "asc" ? "desc" : "asc"))}
                  className={`${buttonSecondaryClass} shrink-0`}
                  aria-label="Toggle sort order"
                >
                  {sortOrder === "asc" ? "↑" : "↓"}
                </button>
              </div>
            </label>
            <label className="block">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">Timer type</span>
              <select
                value={timerFilter}
                onChange={(event) => setTimerFilter(event.target.value as TimerFilter)}
                className="mt-1 w-full rounded-xl border border-[#dbeafe] bg-white px-3 py-2 text-sm text-[#0b1e3a] admin-dark:border-[#1e3a65] admin-dark:bg-[#0f2547] admin-dark:text-zinc-100"
              >
                <option value="all">All timers</option>
                <option value="first">First timer</option>
                <option value="second">Second timer</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">Submission</span>
              <select
                value={submissionFilter}
                onChange={(event) => setSubmissionFilter(event.target.value as SubmissionFilter)}
                className="mt-1 w-full rounded-xl border border-[#dbeafe] bg-white px-3 py-2 text-sm text-[#0b1e3a] admin-dark:border-[#1e3a65] admin-dark:bg-[#0f2547] admin-dark:text-zinc-100"
              >
                <option value="all">All submissions</option>
                <option value="manual">Manual submit</option>
                <option value="auto">Auto submitted</option>
              </select>
            </label>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Showing {visible.length} of {results.length} participants · Sorted by {sortField} ({sortOrder})
          </p>
        </div>
      )}

      {results === null && !error && (
        <p className={`${cardClass} mt-4 p-6 text-center text-sm text-slate-500 admin-dark:text-slate-400`}>
          Loading…
        </p>
      )}

      {notFound && (
        <p className={`${cardClass} mt-4 p-8 text-center text-sm text-slate-500 admin-dark:text-slate-400`}>
          Exam not found — it may not be a Public Exam.
        </p>
      )}

      {error && results === null && !notFound && (
        <div className={`${cardClass} mt-4 p-6 text-center`}>
          <p className="text-sm font-semibold text-red-500">Something went wrong.</p>
          <button type="button" onClick={() => void load()} className={`${buttonSecondaryClass} mt-3`}>
            Try Again
          </button>
        </div>
      )}

      {results !== null && results.length === 0 && !error && (
        <p className={`${cardClass} mt-4 p-8 text-center text-sm text-slate-500 admin-dark:text-slate-400`}>
          No Participants Found
        </p>
      )}

      {visible.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <ul className="space-y-2 min-w-[640px] sm:min-w-0">
            {visible.map((row) => (
              <li key={row.resultId} className={`${cardClass} flex flex-col gap-3 px-4 py-3 sm:gap-3`}>
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                      row.rank === 1
                        ? "bg-amber-400/20 text-amber-600 admin-dark:text-amber-400"
                        : row.rank === 2
                          ? "bg-zinc-500/15 text-zinc-600 admin-dark:text-zinc-300"
                          : row.rank === 3
                            ? "bg-orange-500/15 text-orange-600 admin-dark:text-orange-400"
                            : "bg-zinc-500/10 text-slate-500 admin-dark:text-slate-400"
                    }`}
                    title="Merit position"
                  >
                    #{row.rank ?? "?"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-[#0b1e3a] admin-dark:text-zinc-100">
                      {row.studentName || row.studentUid}
                    </span>
                    <span className="block truncate text-xs text-slate-500 admin-dark:text-slate-400">
                      {[row.studentId, row.email].filter(Boolean).join(" · ") || row.studentUid}
                      {" · "}
                      {formatDate(row.submittedAt)}
                      {row.timeTakenSeconds != null && ` · ⏱ ${formatClock(row.timeTakenSeconds)}`}
                    </span>
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                      row.totalMarks > 0 && row.obtained / row.totalMarks >= 0.6
                        ? "bg-emerald-500/10 text-emerald-600 admin-dark:text-emerald-400"
                        : "bg-red-500/10 text-red-500 admin-dark:text-red-400"
                    }`}
                  >
                    {row.obtained}/{row.totalMarks}
                  </span>
                  {row.isManual ? (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditManual(row)}
                        className={buttonSecondaryClass}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteManualEntry(row)}
                        className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-600 transition hover:bg-red-100 admin-dark:border-red-500/30 admin-dark:bg-red-500/10 admin-dark:text-red-300"
                      >
                        Delete
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void openDetail(row.studentUid)}
                      className={buttonSecondaryClass}
                    >
                      View Answer Sheet
                    </button>
                  )}
                </div>
                {row.isManual ? (
                  <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                    {row.institution && (
                      <span className="rounded-full bg-zinc-500/10 px-2 py-0.5 text-slate-600 admin-dark:text-slate-300">
                        {row.institution}
                      </span>
                    )}
                    {row.additionalInfo && (
                      <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-sky-600 admin-dark:text-sky-400">
                        {row.additionalInfo}
                      </span>
                    )}
                  </div>
                ) : (
                <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                  <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-700 admin-dark:text-emerald-400">
                    ✓ {row.correctCount >= 0 ? row.correctCount : "?"} Correct
                  </span>
                  <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-red-600 admin-dark:text-red-400">
                    ✕ {row.wrongCount >= 0 ? row.wrongCount : "?"} Wrong
                  </span>
                  <span className="rounded-full bg-zinc-500/10 px-2 py-0.5 text-slate-600 admin-dark:text-slate-300">
                    ○ {row.unansweredCount >= 0 ? row.unansweredCount : "?"} Unanswered
                  </span>
                  {row.negativeDeduction > 0 && (
                    <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-red-600 admin-dark:text-red-400">
                      Negative −{row.negativeDeduction}
                    </span>
                  )}
                  {row.timerPenalty > 0 && (
                    <span className="rounded-full bg-orange-500/10 px-2 py-0.5 text-orange-600 admin-dark:text-orange-400">
                      2nd Timer −{row.timerPenalty}
                    </span>
                  )}
                  <span className={`rounded-full px-2 py-0.5 ${row.isSecondTimer ? "bg-orange-500/10 text-orange-600 admin-dark:text-orange-400" : "bg-sky-500/10 text-sky-600 admin-dark:text-sky-400"}`}>
                    {row.isSecondTimer ? "Second Timer" : "First Timer"}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 ${row.submissionType === "auto" ? "bg-amber-500/10 text-amber-700 admin-dark:text-amber-400" : "bg-zinc-500/10 text-slate-600 admin-dark:text-slate-300"}`}>
                    {row.submissionType === "auto" ? "Auto Submitted" : "Manual Submit"}
                  </span>
                  {row.timeTakenSeconds != null && (
                    <span className="rounded-full bg-primary-600/10 px-2 py-0.5 text-primary-600 admin-dark:text-primary-300">
                      Time {formatDurationDetailed(row.timeTakenSeconds)}
                    </span>
                  )}
                </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Student result modal — answer sheet with per-question breakdown */}
      {openStudent && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpenStudent(null);
          }}
        >
          <div className={`${cardClass} max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-b-none p-5 sm:rounded-2xl sm:p-6`}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-extrabold text-[#0b1e3a] admin-dark:text-zinc-100">
                Student Answer Sheet
              </h2>
              <button
                type="button"
                onClick={() => setOpenStudent(null)}
                aria-label="Close student result"
                className="rounded-lg px-2 py-1 text-sm text-slate-500 transition hover:bg-zinc-500/10 hover:text-[#0b1e3a] admin-dark:hover:text-zinc-100"
              >
                ✕
              </button>
            </div>

            {detailLoading && (
              <p className="mt-6 p-6 text-center text-sm text-slate-500">Loading…</p>
            )}
            {detailError && !detailLoading && (
              <div className="mt-6 p-6 text-center">
          <p className="text-sm font-semibold text-red-600 admin-dark:text-red-400">Something went wrong.</p>
                <button
                  type="button"
                  onClick={() => void openDetail(openStudent)}
                  className={`${buttonSecondaryClass} mt-3`}
                >
                  Try Again
                </button>
              </div>
            )}

            {detail && (
              <div className="mt-4">
                {/* Student information */}
                <section className="rounded-xl border border-neutral-200 p-4 admin-dark:border-zinc-700">
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                    Student Information
                  </h3>
                  <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                    {[
                      ["Name", detail.studentName],
                      ["Student ID", detail.studentId ?? "—"],
                      ["Email", detail.email ?? "—"],
                      ["Institution", detail.institution ?? "—"],
                      ["HSC Batch", detail.hscBatch ?? "—"],
                      ["Contact", detail.contactNumber ?? "—"],
                      [
                        "Rank",
                        detail.rank == null ? "—" : `#${detail.rank} of ${detail.participantCount || "—"}`,
                      ],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="font-semibold uppercase tracking-wide text-[10px] text-slate-500">
                          {label}
                        </dt>
                        <dd className="font-semibold text-[#0b1e3a] admin-dark:text-zinc-200">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>

                {/* Marks & ranking — MASTER PROMPT §18 components */}
                <section className="mt-4 rounded-xl border border-neutral-200 p-4 admin-dark:border-zinc-700">
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                    Marks &amp; Ranking
                  </h3>
                  <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-3">
                    {[
                      ["Exam", detail.examTitle],
                      ["Category", detail.categoryName ?? "—"],
                      ["Total Marks", String(detail.totalMarks)],
                      ["Total Questions", String(detail.questions.length)],
                      ["Correct Answers", String(detail.correctCount)],
                      ["Wrong Answers", String(detail.wrongCount)],
                      ["Unanswered", String(detail.unansweredCount)],
                      ["Correct Marks", String(detail.rawMarks)],
                      [
                        `Negative Marking${detail.negativeEnabled ? ` (−${detail.negativePerWrong}/wrong)` : ""}`,
                        detail.negativeDeduction > 0 ? `−${detail.negativeDeduction}` : "0",
                      ],
                      [
                        detail.secondTimerEnabled
                          ? `Second Timer Penalty${detail.isSecondTimer ? "" : " (not applied)"}`
                          : "Second Timer Penalty",
                        detail.timerPenalty > 0 ? `−${detail.timerPenalty}` : "0",
                      ],
                      ["Final Marks", String(detail.finalMarks)],
                      ["Time Taken", formatClock(detail.timeTakenSeconds)],
                      ["Submission Time", formatDate(detail.submittedAt)],
                      ["Start Time", formatDate(detail.startedAt)],
                      [
                        "Submission Status",
                        detail.attemptStatus === "submitted"
                          ? "Completed"
                          : detail.attemptStatus ?? "Completed",
                      ],
                      ["Merit Position", detail.rank == null ? "—" : `#${detail.rank}`],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="font-semibold uppercase tracking-wide text-[10px] text-slate-500">
                          {label}
                        </dt>
                        <dd className="font-semibold text-[#0b1e3a] admin-dark:text-zinc-200">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>

                {/* Answer sheet — MASTER PROMPT §22: question text, student answer, correct answer, marks, negative marks, explanation, status */}
                <section className="mt-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                      Answer Sheet ({detail.questions.length} questions)
                    </h3>
                  </div>
                  <ol className="mt-2 space-y-3">
                    {detail.questions.map((question) => (
                      <li
                        key={question.questionId}
                        className={`rounded-xl border p-4 ${
                          question.status === "correct"
                            ? "border-emerald-500/40"
                            : question.status === "wrong"
                              ? "border-red-500/40"
                              : "border-neutral-200 admin-dark:border-zinc-700"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-bold text-[#0b1e3a] admin-dark:text-zinc-100">
                            Question {String(question.order).padStart(2, "0")}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                              question.status === "correct"
                                ? "bg-emerald-500/10 text-emerald-600"
                                : question.status === "wrong"
                                  ? "bg-red-500/10 text-red-500"
                                  : "bg-zinc-500/10 text-slate-500"
                            }`}
                          >
                            {question.status}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-zinc-800 admin-dark:text-zinc-200">
                          {question.question}
                        </p>
                        <ul className="mt-2 space-y-1 text-xs">
                          {question.options.map((option, index) => (
                            <li
                              key={`${question.questionId}-${index}`}
                              className={`flex items-center gap-2 rounded-lg px-2 py-1 ${
                                index === question.correctAnswer
                                  ? "bg-emerald-500/10 font-bold text-emerald-700 admin-dark:text-emerald-400"
                                  : index === question.studentAnswer
                                    ? "bg-red-500/10 font-bold text-red-600"
                                    : "text-zinc-600 admin-dark:text-zinc-300"
                              }`}
                            >
                              <span className="font-extrabold">
                                {OPTION_LETTERS[index] ?? index + 1}.
                              </span>
                              <span>{option}</span>
                              {index === question.correctAnswer && (
                                <span className="ml-auto text-[10px] uppercase">Correct answer</span>
                              )}
                              {index === question.studentAnswer &&
                                index !== question.correctAnswer && (
                                  <span className="ml-auto text-[10px] uppercase">Student answer</span>
                                )}
                            </li>
                          ))}
                        </ul>
                        <div className="mt-2 grid grid-cols-1 gap-2 text-[11px] font-semibold sm:grid-cols-3">
                          <span className="text-slate-500">
                            Student Answer:{" "}
                            <span className="text-[#0b1e3a] admin-dark:text-zinc-200">
                              {question.studentAnswer == null
                                ? "Not Answered"
                                : OPTION_LETTERS[question.studentAnswer] ?? question.studentAnswer + 1}
                            </span>
                          </span>
                          <span className="text-slate-500">
                            Correct Answer:{" "}
                            <span className="text-[#0b1e3a] admin-dark:text-zinc-200">
                              {question.correctAnswer == null
                                ? "—"
                                : (OPTION_LETTERS[question.correctAnswer] ?? question.correctAnswer + 1)}
                            </span>
                          </span>
                          <span className="text-slate-500">
                            Marks: <span className="text-[#0b1e3a] admin-dark:text-zinc-200">{question.marks}</span>
                            <span className="ml-2 text-slate-500">
                              Obtained:{" "}
                              <span className={question.status === "correct" ? "text-emerald-600" : "text-[#0b1e3a] admin-dark:text-zinc-200"}>
                                {question.status === "correct" ? `+${question.marks}` : "0"}
                              </span>
                            </span>
                          </span>
                        </div>
                        {question.explanation && (
                          <div className="mt-2 rounded-lg bg-sky-500/10 px-3 py-2 text-xs leading-relaxed text-sky-800 admin-dark:text-sky-200">
                            <span className="font-extrabold">Explanation: </span>{question.explanation}
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AccessLoading, AccessMessage } from "@/components/auth/AccessGuard";
import {
  buttonPrimaryClass,
  buttonSecondaryClass,
  cardClass,
  inputClass,
  labelClass,
  noticeClass,
  useAdminGate,
  type Notice,
} from "@/components/admin/admin-ui";
import {
  computeManualRankings,
  filterManualRankings,
  formatOrdinalRank,
  type ManualRankingEntry,
  type ManualRankingExamOption,
  type ManualRankingSortKey,
} from "@/lib/manual-ranking-pure";

type FormState = {
  studentName: string;
  institution: string;
  rollNumber: string;
  obtainedMarks: string;
  totalMarks: string;
  manualRank: string;
  additionalInfo: string;
};

const EMPTY_FORM: FormState = {
  studentName: "",
  institution: "",
  rollNumber: "",
  obtainedMarks: "",
  totalMarks: "",
  manualRank: "",
  additionalInfo: "",
};

type ExamMeta = {
  id: string;
  title: string;
  subject: string;
  courseType: string;
  totalMarks: number;
  status: string;
};

export default function ManualRankingManager() {
  const gate = useAdminGate();
  const [exams, setExams] = useState<ManualRankingExamOption[]>([]);
  const [loadingExams, setLoadingExams] = useState(true);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [examSearch, setExamSearch] = useState("");

  const [examMeta, setExamMeta] = useState<ExamMeta | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [entries, setEntries] = useState<ManualRankingEntry[]>([]);
  const [loadingRanking, setLoadingRanking] = useState(false);

  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<ManualRankingSortKey>("rank");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const loadExams = useCallback(async () => {
    if (!gate.ready) return;
    setLoadingExams(true);
    try {
      const res = await fetch("/api/admin/manual-ranking", {
        headers: gate.headers,
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        exams?: ManualRankingExamOption[];
      };
      const list = Array.isArray(data.exams) ? data.exams : [];
      setExams(list);
      setSelectedExamId((prev) => prev || list[0]?.id || "");
    } catch {
      setNotice({ kind: "error", text: "Failed to load exams." });
    } finally {
      setLoadingExams(false);
    }
  }, [gate.ready, gate.headers]);

  useEffect(() => {
    void loadExams();
  }, [loadExams]);

  const loadExamRanking = useCallback(
    async (examId: string) => {
      if (!gate.ready || !examId) return;
      setLoadingRanking(true);
      setNotice(null);
      try {
        const res = await fetch(
          `/api/admin/manual-ranking?examId=${encodeURIComponent(examId)}`,
          { headers: gate.headers, cache: "no-store" },
        );
        const data = (await res.json().catch(() => ({}))) as {
          exam?: ExamMeta;
          enabled?: boolean;
          entries?: ManualRankingEntry[];
          error?: string;
        };
        if (!res.ok) {
          setNotice({ kind: "error", text: data.error ?? "Failed to load ranking list." });
          return;
        }
        setExamMeta(data.exam ?? null);
        setEnabled(Boolean(data.enabled));
        setEntries(Array.isArray(data.entries) ? data.entries : []);
      } catch {
        setNotice({ kind: "error", text: "Failed to load ranking list." });
      } finally {
        setLoadingRanking(false);
      }
    },
    [gate.ready, gate.headers],
  );

  useEffect(() => {
    if (selectedExamId) {
      setShowForm(false);
      setEditingId(null);
      void loadExamRanking(selectedExamId);
    }
  }, [selectedExamId, loadExamRanking]);

  const filteredExams = useMemo(() => {
    const q = examSearch.trim().toLowerCase();
    if (!q) return exams;
    return exams.filter(
      (ex) =>
        ex.title.toLowerCase().includes(q) ||
        ex.id.toLowerCase().includes(q) ||
        ex.subject.toLowerCase().includes(q),
    );
  }, [exams, examSearch]);

  const visibleEntries = useMemo(() => {
    const sorted = computeManualRankings(entries, sortBy);
    return filterManualRankings(sorted, search);
  }, [entries, sortBy, search]);

  const stats = useMemo(() => {
    if (entries.length === 0) return { count: 0, highest: null as number | null, avg: null as number | null };
    let max = -Infinity;
    let sum = 0;
    for (const e of entries) {
      if (e.obtainedMarks > max) max = e.obtainedMarks;
      sum += e.obtainedMarks;
    }
    return {
      count: entries.length,
      highest: Math.round(max * 100) / 100,
      avg: Math.round((sum / entries.length) * 100) / 100,
    };
  }, [entries]);

  function openAddForm() {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      totalMarks: examMeta?.totalMarks ? String(examMeta.totalMarks) : "",
    });
    setShowForm(true);
    setNotice(null);
  }

  function openEditForm(entry: ManualRankingEntry) {
    setEditingId(entry.id);
    setForm({
      studentName: entry.studentName,
      institution: entry.institution ?? "",
      rollNumber: entry.rollNumber ?? "",
      obtainedMarks: String(entry.obtainedMarks),
      totalMarks: entry.totalMarks !== null ? String(entry.totalMarks) : "",
      manualRank: entry.manualRank !== null ? String(entry.manualRank) : "",
      additionalInfo: entry.additionalInfo ?? "",
    });
    setShowForm(true);
    setNotice(null);
  }

  async function toggleEnabled(nextEnabled: boolean) {
    if (!selectedExamId || toggling) return;
    setToggling(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/manual-ranking", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify({ examId: selectedExamId, enabled: nextEnabled }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        enabled?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setNotice({ kind: "error", text: data.error ?? "Failed to update status." });
        return;
      }
      const updated = Boolean(data.enabled);
      setEnabled(updated);
      setExams((prev) =>
        prev.map((ex) =>
          ex.id === selectedExamId ? { ...ex, manualRankingEnabled: updated } : ex,
        ),
      );
      setNotice({
        kind: "success",
        text: updated
          ? "Manual Ranking enabled — now visible on this exam's public ranking page."
          : "Manual Ranking disabled — hidden from the public ranking page.",
      });
    } catch {
      setNotice({ kind: "error", text: "Failed to update status." });
    } finally {
      setToggling(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedExamId || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const payload = {
        ...(editingId ? { id: editingId } : { examId: selectedExamId }),
        studentName: form.studentName.trim(),
        institution: form.institution.trim() || null,
        rollNumber: form.rollNumber.trim() || null,
        obtainedMarks: form.obtainedMarks === "" ? "" : Number(form.obtainedMarks),
        totalMarks: form.totalMarks === "" ? null : Number(form.totalMarks),
        manualRank: form.manualRank === "" ? null : Number(form.manualRank),
        additionalInfo: form.additionalInfo.trim() || null,
      };

      const res = await fetch("/api/admin/manual-ranking", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        entries?: ManualRankingEntry[];
        error?: string;
      };
      if (!res.ok) {
        setNotice({ kind: "error", text: data.error ?? "Failed to save student ranking." });
        return;
      }
      const nextEntries = Array.isArray(data.entries) ? data.entries : [];
      setEntries(nextEntries);
      setExams((prev) =>
        prev.map((ex) =>
          ex.id === selectedExamId ? { ...ex, entryCount: nextEntries.length } : ex,
        ),
      );
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      setNotice({
        kind: "success",
        text: editingId
          ? "Student ranking updated and ranks recalculated."
          : "Student added to manual ranking list.",
      });
    } catch {
      setNotice({ kind: "error", text: "Failed to save student ranking." });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(entry: ManualRankingEntry) {
    if (busy) return;
    if (!window.confirm(`Delete "${entry.studentName}" from this ranking list?`)) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/manual-ranking", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify({ id: entry.id }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        entries?: ManualRankingEntry[];
        error?: string;
      };
      if (!res.ok) {
        setNotice({ kind: "error", text: data.error ?? "Failed to delete entry." });
        return;
      }
      const nextEntries = Array.isArray(data.entries) ? data.entries : [];
      setEntries(nextEntries);
      setExams((prev) =>
        prev.map((ex) =>
          ex.id === selectedExamId ? { ...ex, entryCount: nextEntries.length } : ex,
        ),
      );
      setNotice({ kind: "success", text: `Deleted "${entry.studentName}" and updated ranks.` });
    } catch {
      setNotice({ kind: "error", text: "Failed to delete entry." });
    } finally {
      setBusy(false);
    }
  }

  if (!gate.ready) {
    return gate.denied ? (
      <AccessMessage
        title="Administrators only"
        message="Restricted to authorized administrators with result management permission."
        actionLabel="Back to Admin Home"
        actionHref="/admin"
      />
    ) : (
      <AccessLoading label="Checking admin access…" />
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-primary-600 admin-dark:text-primary-400">
            Result Control
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0b1e3a] admin-dark:text-white sm:text-3xl">
            Manual Exam Ranking
          </h1>
          <p className="mt-1 text-sm text-slate-500 admin-dark:text-slate-400">
            Create and manage exam-wise manual merit lists without modifying automatic exam results.
          </p>
        </div>
        <Link href="/admin/result-control" className={buttonSecondaryClass}>
          ← Back to Result Control
        </Link>
      </header>

      {/* 1. Exam Selector & Enable Toggle */}
      <div className={`${cardClass} mt-6 p-5`}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-4">
            <label className={labelClass} htmlFor="mr-exam-filter">
              Filter Exams
            </label>
            <input
              id="mr-exam-filter"
              type="text"
              className={inputClass}
              placeholder="Search exam title or subject…"
              value={examSearch}
              onChange={(e) => setExamSearch(e.target.value)}
            />
          </div>

          <div className="lg:col-span-5">
            <label className={labelClass} htmlFor="mr-exam-select">
              Select Exam ({filteredExams.length})
            </label>
            <select
              id="mr-exam-select"
              className={inputClass}
              value={selectedExamId}
              disabled={loadingExams || filteredExams.length === 0}
              onChange={(e) => setSelectedExamId(e.target.value)}
            >
              {filteredExams.length === 0 ? (
                <option value="">No exams found</option>
              ) : (
                filteredExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title} {ex.manualRankingEnabled ? "● LIVE" : ""} ({ex.entryCount})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:col-span-3 lg:justify-end">
            <button
              type="button"
              disabled={!selectedExamId || toggling}
              onClick={() => void toggleEnabled(!enabled)}
              className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                enabled
                  ? "border border-emerald-500/40 bg-emerald-600 text-white hover:bg-emerald-700"
                  : "border border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 admin-dark:border-[#1e3a65] admin-dark:bg-[#0f2547] admin-dark:text-slate-200"
              }`}
            >
              {toggling
                ? "Updating…"
                : enabled
                  ? "Manual Ranking: ON"
                  : "Manual Ranking: OFF"}
            </button>

            {selectedExamId && (
              <Link
                href={`/exam/${encodeURIComponent(selectedExamId)}/ranking`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-3.5 py-2.5 text-xs font-bold text-[#1a3a78] transition hover:bg-[#dbeafe] admin-dark:border-[#1e3a65] admin-dark:bg-[#0f2547] admin-dark:text-[#93c5fd]"
              >
                Public Page ↗
              </Link>
            )}
          </div>
        </div>

        {examMeta && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-xs admin-dark:border-[#1e3a65]">
            <span className="rounded-full bg-slate-100 px-3 py-1 font-bold text-slate-700 admin-dark:bg-[#0f2547] admin-dark:text-slate-300">
              Total Marks: {examMeta.totalMarks}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 font-bold text-slate-700 admin-dark:bg-[#0f2547] admin-dark:text-slate-300">
              Students: {stats.count}
            </span>
            {stats.highest !== null && (
              <span className="rounded-full bg-emerald-50 px-3 py-1 font-bold text-emerald-700 admin-dark:bg-emerald-500/15 admin-dark:text-emerald-300">
                Highest: {stats.highest}
              </span>
            )}
            {stats.avg !== null && (
              <span className="rounded-full bg-blue-50 px-3 py-1 font-bold text-blue-700 admin-dark:bg-blue-500/15 admin-dark:text-blue-300">
                Average: {stats.avg}
              </span>
            )}
            <span
              className={`ml-auto rounded-full px-3 py-1 font-extrabold ${
                enabled
                  ? "bg-emerald-100 text-emerald-800 admin-dark:bg-emerald-500/20 admin-dark:text-emerald-300"
                  : "bg-amber-100 text-amber-800 admin-dark:bg-amber-500/20 admin-dark:text-amber-300"
              }`}
            >
              {enabled ? "Published on Public Ranking Page" : "Draft / Hidden from Public"}
            </span>
          </div>
        )}
      </div>

      {notice && <p role="status" className={`mt-4 ${noticeClass(notice)}`}>{notice.text}</p>}

      {/* 2. Add / Edit Student Form */}
      {showForm && selectedExamId && (
        <form onSubmit={handleSubmit} className={`${cardClass} mt-5 p-5`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#0b1e3a] admin-dark:text-white">
              {editingId ? "Edit Student Ranking" : "Add New Student to Ranking"}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 admin-dark:text-slate-400 admin-dark:hover:text-white"
            >
              Close ✕
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="mr-name">
                Student Name *
              </label>
              <input
                id="mr-name"
                required
                className={inputClass}
                placeholder="e.g. Tanvir Ahmed"
                value={form.studentName}
                onChange={(e) => setForm({ ...form, studentName: e.target.value })}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="mr-inst">
                Institution / College (Optional)
              </label>
              <input
                id="mr-inst"
                className={inputClass}
                placeholder="e.g. Notre Dame College"
                value={form.institution}
                onChange={(e) => setForm({ ...form, institution: e.target.value })}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="mr-roll">
                Roll Number (Optional)
              </label>
              <input
                id="mr-roll"
                className={inputClass}
                placeholder="e.g. MS-1024"
                value={form.rollNumber}
                onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="mr-obtained">
                Obtained Marks *
              </label>
              <input
                id="mr-obtained"
                type="number"
                step="0.01"
                required
                className={inputClass}
                placeholder="e.g. 92.5"
                value={form.obtainedMarks}
                onChange={(e) => setForm({ ...form, obtainedMarks: e.target.value })}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="mr-total">
                Total Marks (Optional)
              </label>
              <input
                id="mr-total"
                type="number"
                step="0.01"
                min="0"
                className={inputClass}
                placeholder={examMeta ? String(examMeta.totalMarks) : "e.g. 100"}
                value={form.totalMarks}
                onChange={(e) => setForm({ ...form, totalMarks: e.target.value })}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="mr-rank">
                Rank Position (Optional — auto if blank)
              </label>
              <input
                id="mr-rank"
                type="number"
                min="1"
                step="1"
                className={inputClass}
                placeholder="Auto-calculated by marks"
                value={form.manualRank}
                onChange={(e) => setForm({ ...form, manualRank: e.target.value })}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className={labelClass} htmlFor="mr-info">
                Additional Information (Optional)
              </label>
              <input
                id="mr-info"
                className={inputClass}
                placeholder="e.g. Gift Winner · HSC 2026 · Dhaka"
                value={form.additionalInfo}
                onChange={(e) => setForm({ ...form, additionalInfo: e.target.value })}
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button type="submit" disabled={busy} className={buttonPrimaryClass}>
              {busy ? "Saving…" : editingId ? "Update Student" : "Add Student"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className={buttonSecondaryClass}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* 3. Toolbar & Ranking List */}
      <div className={`${cardClass} mt-5 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <input
              type="text"
              className={`${inputClass} max-w-xs`}
              placeholder="Search student, college, roll…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              aria-label="Sort ranking list"
              className={`${inputClass} w-auto min-w-[180px]`}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ManualRankingSortKey)}
            >
              <option value="rank">Sort: Rank (1st → Last)</option>
              <option value="marks_desc">Sort: Marks (High → Low)</option>
              <option value="marks_asc">Sort: Marks (Low → High)</option>
              <option value="name_asc">Sort: Name (A → Z)</option>
            </select>
          </div>

          <button
            type="button"
            disabled={!selectedExamId}
            onClick={openAddForm}
            className={buttonPrimaryClass}
          >
            + Add New Student
          </button>
        </div>

        {loadingRanking ? (
          <p className="py-12 text-center text-sm font-semibold text-slate-500 admin-dark:text-slate-400">
            Loading ranking entries…
          </p>
        ) : visibleEntries.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 p-10 text-center admin-dark:border-[#1e3a65]">
            <p className="text-sm font-bold text-[#0b1e3a] admin-dark:text-white">
              {entries.length === 0
                ? "No students added to this exam's manual ranking yet."
                : "No matching students found."}
            </p>
            <p className="mt-1 text-xs text-slate-500 admin-dark:text-slate-400">
              {entries.length === 0
                ? "Click 'Add New Student' to start building the merit list."
                : "Try a different search keyword."}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="mt-5 hidden overflow-x-auto rounded-xl border border-slate-200 admin-dark:border-[#1e3a65] md:block">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 admin-dark:border-[#1e3a65] admin-dark:bg-[#0f2547] admin-dark:text-slate-400">
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Institution</th>
                    <th className="px-3 py-3">Roll</th>
                    <th className="px-3 py-3 text-center">Marks</th>
                    <th className="px-4 py-3">Additional Info</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleEntries.map((entry) => (
                    <tr
                      key={entry.id}
                      className="border-b border-slate-100 last:border-0 admin-dark:border-[#1e3a65]/60"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-[#0b1e3a] admin-dark:text-white">
                            {formatOrdinalRank(entry.rank)}
                          </span>
                          {entry.isTied && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 admin-dark:bg-amber-500/20 admin-dark:text-amber-300">
                              Tie
                            </span>
                          )}
                          {entry.manualRank !== null && (
                            <span
                              className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800 admin-dark:bg-blue-500/20 admin-dark:text-blue-300"
                              title={`Manual override (Auto rank: ${entry.autoRank})`}
                            >
                              Manual
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-bold text-[#0b1e3a] admin-dark:text-white">
                        {entry.studentName}
                      </td>
                      <td className="px-4 py-3 text-slate-600 admin-dark:text-slate-300">
                        {entry.institution ?? "—"}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-600 admin-dark:text-slate-300">
                        {entry.rollNumber ?? "—"}
                      </td>
                      <td className="px-3 py-3 text-center font-extrabold text-primary-600 admin-dark:text-primary-400">
                        {entry.obtainedMarks}
                        {entry.totalMarks !== null && (
                          <span className="text-xs font-semibold text-slate-400">
                            {" "}
                            / {entry.totalMarks}
                          </span>
                        )}
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-3 text-xs text-slate-500 admin-dark:text-slate-400">
                        {entry.additionalInfo ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => openEditForm(entry)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 admin-dark:border-[#1e3a65] admin-dark:text-slate-200 admin-dark:hover:bg-[#0f2547]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(entry)}
                            className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700 hover:bg-red-100 admin-dark:border-red-500/30 admin-dark:bg-red-500/10 admin-dark:text-red-300"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <ul className="mt-5 space-y-3 md:hidden">
              {visibleEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 admin-dark:border-[#1e3a65] admin-dark:bg-[#0f2547]/60"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-primary-600 px-2 py-0.5 text-xs font-extrabold text-white">
                          {formatOrdinalRank(entry.rank)}
                        </span>
                        {entry.isTied && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 admin-dark:bg-amber-500/20 admin-dark:text-amber-300">
                            Tie
                          </span>
                        )}
                        {entry.manualRank !== null && (
                          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800 admin-dark:bg-blue-500/20 admin-dark:text-blue-300">
                            Manual
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm font-extrabold text-[#0b1e3a] admin-dark:text-white">
                        {entry.studentName}
                      </p>
                      {entry.institution && (
                        <p className="text-xs text-slate-600 admin-dark:text-slate-300">
                          {entry.institution}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-base font-extrabold text-primary-600 admin-dark:text-primary-400">
                        {entry.obtainedMarks}
                      </p>
                      {entry.totalMarks !== null && (
                        <p className="text-[11px] font-semibold text-slate-400">
                          of {entry.totalMarks}
                        </p>
                      )}
                    </div>
                  </div>
                  {(entry.rollNumber || entry.additionalInfo) && (
                    <div className="mt-2 space-y-0.5 text-xs text-slate-500 admin-dark:text-slate-400">
                      {entry.rollNumber && <p>Roll: {entry.rollNumber}</p>}
                      {entry.additionalInfo && <p>{entry.additionalInfo}</p>}
                    </div>
                  )}
                  <div className="mt-3 flex gap-2 border-t border-slate-200 pt-3 admin-dark:border-[#1e3a65]">
                    <button
                      type="button"
                      onClick={() => openEditForm(entry)}
                      className="flex-1 rounded-lg border border-slate-200 bg-white py-1.5 text-xs font-bold text-slate-700 admin-dark:border-[#1e3a65] admin-dark:bg-[#112544] admin-dark:text-slate-200"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(entry)}
                      className="flex-1 rounded-lg border border-red-200 bg-red-50 py-1.5 text-xs font-bold text-red-700 admin-dark:border-red-500/30 admin-dark:bg-red-500/10 admin-dark:text-red-300"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

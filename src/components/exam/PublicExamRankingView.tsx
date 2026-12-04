"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  filterManualRankings,
  formatOrdinalRank,
  type ManualRankingEntry,
} from "@/lib/manual-ranking-pure";

type PublicExamRankingProps = {
  exam: {
    id: string;
    title: string;
    subject: string;
    courseType: string;
    totalMarks: number;
  };
  enabled: boolean;
  entries: ManualRankingEntry[];
};

function rankAccent(rank: number): string {
  if (rank === 1) return "border-yellow-500/40 bg-yellow-500/10 text-yellow-300";
  if (rank === 2) return "border-neutral-400/40 bg-neutral-400/10 text-neutral-200";
  if (rank === 3) return "border-amber-600/40 bg-amber-600/10 text-amber-300";
  return "border-ink/10 bg-dark-850 text-neutral-300";
}

export default function PublicExamRankingView({
  exam,
  enabled,
  entries,
}: PublicExamRankingProps) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(
    () => filterManualRankings(entries, search),
    [entries, search],
  );

  const topThree = useMemo(
    () => entries.filter((e) => e.rank <= 3).slice(0, 6),
    [entries],
  );

  const showRoll = useMemo(() => entries.some((e) => Boolean(e.rollNumber)), [entries]);
  const showInfo = useMemo(() => entries.some((e) => Boolean(e.additionalInfo)), [entries]);

  if (!enabled) {
    return (
      <div className="rounded-2xl border border-ink/10 bg-dark-900 p-8 text-center">
        <p className="text-base font-extrabold text-heading">
          Ranking List Not Published Yet
        </p>
        <p className="mx-auto mt-2 max-w-md text-sm text-neutral-400">
          The official merit list for {exam.title} has not been published yet. Please check back later.
        </p>
        <Link
          href={`/exam/${encodeURIComponent(exam.id)}`}
          className="mt-6 inline-block rounded-xl bg-primary-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-primary-900/40 transition hover:bg-primary-700"
        >
          Back to Exam
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-primary-600/30 bg-dark-900 p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center rounded-full border border-primary-500/40 bg-primary-600/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-primary-300">
              Official Merit List
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-heading sm:text-3xl">
              {exam.title}
            </h1>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-neutral-400">
              {exam.subject && <span>Subject: {exam.subject}</span>}
              <span>Total Marks: {exam.totalMarks}</span>
              <span>Ranked Students: {entries.length}</span>
            </div>
          </div>
          <Link
            href={`/exam/${encodeURIComponent(exam.id)}`}
            className="rounded-xl border border-ink/15 bg-dark-850 px-4 py-2 text-xs font-bold text-neutral-200 transition hover:border-primary-500/40 hover:text-white"
          >
            ← Exam Details
          </Link>
        </div>
      </div>

      {/* Top 3 Highlight Cards */}
      {topThree.length > 0 && !search.trim() && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {topThree.slice(0, 3).map((entry) => (
            <div
              key={entry.id}
              className={`rounded-2xl border p-4 text-center ${rankAccent(entry.rank)}`}
            >
              <div className="inline-flex items-center gap-1.5">
                <span className="text-sm font-extrabold uppercase tracking-wider">
                  {formatOrdinalRank(entry.rank)} Place
                </span>
                {entry.isTied && (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold">
                    Tie
                  </span>
                )}
              </div>
              <p className="mt-2 truncate text-base font-extrabold text-heading">
                {entry.studentName}
              </p>
              {entry.institution && (
                <p className="mt-0.5 truncate text-xs text-neutral-400">
                  {entry.institution}
                </p>
              )}
              <p className="mt-3 text-lg font-extrabold text-white">
                {entry.obtainedMarks}
                {entry.totalMarks !== null && (
                  <span className="text-xs font-semibold text-neutral-400">
                    {" "}
                    / {entry.totalMarks}
                  </span>
                )}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Search + Ranking List */}
      <div className="rounded-2xl border border-ink/10 bg-dark-900 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-heading">
            Merit Ranking ({filtered.length})
          </h2>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, institution or roll…"
            className="w-full rounded-xl border border-ink/15 bg-dark-950 px-3.5 py-2 text-sm text-heading placeholder:text-neutral-500 focus:border-primary-500 focus:outline-none sm:max-w-xs"
          />
        </div>

        {filtered.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-ink/15 bg-dark-950/60 p-8 text-center text-sm text-neutral-400">
            {entries.length === 0
              ? "No ranking entries have been added yet."
              : "No students match your search."}
          </p>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="mt-4 hidden overflow-x-auto rounded-xl border border-ink/10 md:block">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-ink/10 bg-ink/5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Institution</th>
                    {showRoll && <th className="px-3 py-3">Roll</th>}
                    <th className="px-4 py-3 text-right">Marks</th>
                    {showInfo && <th className="px-4 py-3">Note</th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((entry) => (
                    <tr
                      key={entry.id}
                      className="border-b border-ink/5 last:border-0 hover:bg-ink/5"
                    >
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-extrabold ${rankAccent(entry.rank)}`}
                        >
                          {formatOrdinalRank(entry.rank)}
                          {entry.isTied && (
                            <span className="text-[10px] opacity-80">(Tie)</span>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold text-heading">
                        {entry.studentName}
                      </td>
                      <td className="px-4 py-3 text-neutral-300">
                        {entry.institution ?? "—"}
                      </td>
                      {showRoll && (
                        <td className="px-3 py-3 font-mono text-xs text-neutral-400">
                          {entry.rollNumber ?? "—"}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right font-extrabold text-primary-400">
                        {entry.obtainedMarks}
                        {entry.totalMarks !== null && (
                          <span className="text-xs font-semibold text-neutral-500">
                            {" "}
                            / {entry.totalMarks}
                          </span>
                        )}
                      </td>
                      {showInfo && (
                        <td className="px-4 py-3 text-xs text-neutral-400">
                          {entry.additionalInfo ?? "—"}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <ul className="mt-4 space-y-2.5 md:hidden">
              {filtered.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-xl border border-ink/10 bg-dark-950/70 p-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-extrabold ${rankAccent(entry.rank)}`}
                        >
                          {formatOrdinalRank(entry.rank)}
                          {entry.isTied && <span className="text-[10px]">(Tie)</span>}
                        </span>
                        {entry.rollNumber && (
                          <span className="font-mono text-[11px] text-neutral-500">
                            #{entry.rollNumber}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-heading">
                        {entry.studentName}
                      </p>
                      {entry.institution && (
                        <p className="text-xs text-neutral-400">{entry.institution}</p>
                      )}
                      {entry.additionalInfo && (
                        <p className="mt-1 text-[11px] text-neutral-500">
                          {entry.additionalInfo}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-base font-extrabold text-primary-400">
                        {entry.obtainedMarks}
                      </p>
                      {entry.totalMarks !== null && (
                        <p className="text-[11px] text-neutral-500">
                          / {entry.totalMarks}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

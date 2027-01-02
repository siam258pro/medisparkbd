"use client";

import Link from "next/link";
import { hasControlAccess, useAdminGate } from "@/components/admin/admin-ui";
import { AccessLoading } from "@/components/auth/AccessGuard";
import {
  PendingIndicator,
  useEnrollmentPendingTotals,
} from "@/components/admin/EnrollmentControlShared";

/**
 * Admin Panel Home — exactly 12 control cards (2 columns × 6 rows on every
 * device), each with an icon on the left and the control name on the right.
 * RBAC: cards are filtered by the canonical Role → Permission → Control map;
 * each role sees exactly its permitted set.
 */

const CARDS: Array<{ href: string; icon: string; title: string }> = [
  { href: "/admin/website-information", icon: "🌐", title: "Website Information" },
  { href: "/admin/enrollment-control", icon: "📋", title: "Enrollment Control" },
  { href: "/admin/home-control", icon: "🏡", title: "Home Control" },
  { href: "/admin/course-control", icon: "📚", title: "Course Control" },
  { href: "/admin/course-content-control", icon: "📖", title: "Course Content Control" },
  { href: "/admin/material-pdf", icon: "📄", title: "Material PDF Generator" },
  { href: "/admin/public-exam-control", icon: "📝", title: "Free Exam Control" },
  { href: "/admin/qa-control", icon: "❓", title: "Q&A Control" },
  { href: "/admin/dashboard-control", icon: "📊", title: "Dashboard Control" },
  { href: "/admin/student-control", icon: "👨‍🎓", title: "Student Control" },
  { href: "/admin/brand-ambassador", icon: "🎖️", title: "Brand Ambassador" },
  { href: "/admin/result-control", icon: "🏆", title: "Result Control" },
  { href: "/admin/notification-control", icon: "🔔", title: "Notification Control" },
  { href: "/admin/admin-center", icon: "🛡️", title: "Admin Center" },
];

// Card visibility uses the canonical control map (single source of truth in
// `src/lib/admin-access.ts`) — identical to the sidebar/route guards.
function hasAccess(
  role: string | null,
  permissions: string[],
  href: string,
): boolean {
  return hasControlAccess(role, permissions, href);
}

export default function AdminHomePage() {
  const gate = useAdminGate();
  const ready = gate.ready;
  const { totalPending } = useEnrollmentPendingTotals();
  // While gate is resolving, show nothing (fail-closed) — never flash all 12 cards
  // to a Moderator/Teacher, otherwise UI shows a section as accessible while the
  // route guard (AdminShell isDeniedByRole) would block it.
  const visibleCards = ready
    ? CARDS.filter((card) => hasAccess(gate.role, gate.permissions, card.href))
    : [];
  if (!ready) {
    return (
      <section className="mx-auto max-w-6xl px-3 py-10 sm:px-6">
        <header>
          <p className="text-xs font-bold uppercase tracking-widest text-[#d61532] admin-dark:text-[#f4a3ae]">
            Admin Panel
          </p>
          <h1 className="mt-2 text-2xl font-extrabold text-[#111113] sm:text-3xl admin-dark:text-white">
            MediSpark Management
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500 admin-dark:text-[#a1a1aa]">
            The Main Website with full control. Pick a section — every change is
            saved to MySQL and appears on the Main Website immediately.
          </p>
        </header>
        <AccessLoading label="Loading Admin Panel…" />
      </section>
    );
  }
  return (
    <section className="mx-auto max-w-6xl px-3 py-10 sm:px-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-[#d61532] admin-dark:text-[#f4a3ae]">
          Admin Panel
        </p>
        <h1 className="mt-2 text-2xl font-extrabold text-[#111113] sm:text-3xl admin-dark:text-white">
          MediSpark Management
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500 admin-dark:text-[#a1a1aa]">
          The Main Website with full control. Pick a section — every change is
          saved to MySQL and appears on the Main Website immediately.
        </p>
      </header>

      {visibleCards.length === 0 && (
        <div className="mt-8 rounded-xl border border-yellow-500/30 bg-yellow-500/10 px-4 py-6 text-center">
          <p className="text-sm font-bold text-yellow-600 admin-dark:text-yellow-300">No accessible controls for your role.</p>
          <p className="mt-1 text-xs text-yellow-800/70 admin-dark:text-yellow-200/70">Contact an Admin to grant permissions.</p>
        </div>
      )}
      {gate.role === "teacher" && (
        <p className="mt-4 rounded-xl border border-[#eaeaea] bg-[#f5f5f7] px-4 py-3 text-xs font-semibold text-[#c8102e] admin-dark:border-[#2a2a2f] admin-dark:bg-[#1f1f23] admin-dark:text-[#f4a3ae]">
          Teacher access: Website & Home · Course Content · Public Exam · Q&A · Result · Notification & Dashboard
        </p>
      )}
      {/* Exactly 2 columns × 6 rows on every device — Unified Smart Card */}
      <nav className="mt-8 grid grid-cols-2 gap-3 sm:gap-4">
        {visibleCards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="group relative flex min-h-[72px] items-center gap-3 overflow-hidden rounded-2xl border border-[#eaeaea] bg-white p-3 shadow-sm shadow-[#111113]/5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#f4a3ae] hover:shadow-md hover:shadow-[#111113]/10 sm:min-h-[84px] sm:p-5 admin-dark:border-[#2a2a2f] admin-dark:bg-[#141416] admin-dark:shadow-black/20 admin-dark:hover:border-[#d61532]"
          >
            {card.href === "/admin/enrollment-control" && (
              <PendingIndicator count={totalPending} className="right-2 top-2" />
            )}
            <span
              aria-hidden
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f5f5f7] text-lg ring-1 ring-[#eaeaea] transition group-hover:bg-[#c8102e] group-hover:text-white group-hover:ring-[#c8102e] sm:h-12 sm:w-12 sm:text-2xl admin-dark:bg-[#17171a] admin-dark:ring-[#2a2a2f] admin-dark:group-hover:bg-[#d61532]"
            >
              {card.icon}
            </span>
            <span className="min-w-0 flex-1 break-words text-sm font-extrabold leading-snug text-[#111113] transition group-hover:text-[#c8102e] sm:text-base admin-dark:text-white admin-dark:group-hover:text-[#f4a3ae]">
              {card.title}
            </span>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
              className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-[#d61532] admin-dark:text-[#a1a1aa] admin-dark:group-hover:text-[#f4a3ae]"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        ))}
      </nav>
    </section>
  );
}

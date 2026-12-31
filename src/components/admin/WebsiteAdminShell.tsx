"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { hasControlAccess, useAdminGate } from "@/components/admin/admin-ui";
import { AccessLoading } from "@/components/auth/AccessGuard";
import AdminToastProvider from "@/components/admin/AdminToastProvider";
import { AdminThemeProvider, useAdminTheme } from "@/components/admin/AdminThemeProvider";
import AdminThemeToggle from "@/components/admin/AdminThemeToggle";
import { useOverlayBackClose } from "@/components/navigation/useOverlayBackClose";

/**
 * Website-styled Admin shell — Premium Navy Blue Smart Theme
 * Deep Navy sidebar/drawer, White/Light-Blue header, cohesive Smart Cards.
 * Every option opens a dedicated management page — functionality unchanged.
 */
const ADMIN_NAV = [
  { label: "HOME", href: "/admin" },
  { label: "Website Control", href: "/admin/website-information" },
  { label: "Enrollment Control", href: "/admin/enrollment-control" },
  { label: "Home Page Control", href: "/admin/home-control" },
  { label: "Course Control", href: "/admin/course-control" },
  { label: "Course Content Control", href: "/admin/course-content-control" },
  { label: "Free Exam Control", href: "/admin/public-exam-control" },
  { label: "Q&A Control", href: "/admin/qa-control" },
  { label: "Dashboard Control", href: "/admin/dashboard-control" },
  { label: "Student Control", href: "/admin/student-control" },
  { label: "Result Control", href: "/admin/result-control" },
  { label: "Result Board", href: "/admin/result-control/board" },
  { label: "Notification Control", href: "/admin/notification-control" },
  { label: "Admin Center", href: "/admin/admin-center" },
] as const;

export default function WebsiteAdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminThemeProvider>
      <AdminToastProvider>
        <WebsiteAdminShellInner>{children}</WebsiteAdminShellInner>
      </AdminToastProvider>
    </AdminThemeProvider>
  );
}

function WebsiteAdminShellInner({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const gate = useAdminGate();
  const { user, logout: signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const { theme } = useAdminTheme();
  // Browser/device Back closes the drawer first (no navigation).
  useOverlayBackClose(menuOpen, () => setMenuOpen(false));

  // Close drawer only after route actually changes (mirrors AdminShell)
  const lastPathRef = useRef(pathname);
  useEffect(() => {
    if (menuOpen && pathname !== lastPathRef.current) {
      lastPathRef.current = pathname;
      setMenuOpen(false);
    }
  }, [menuOpen, pathname]);

  if (!gate.ready) {
    if (gate.error) {
      return (
        <div data-admin-theme={theme} className="flex min-h-screen items-center justify-center bg-[#f6f6f8] px-4 admin-dark:bg-[#09090b]">
          <div className="max-w-md rounded-2xl border border-[#eaeaea] bg-white p-8 text-center shadow-lg admin-dark:border-[#2a2a2f] admin-dark:bg-[#141416]">
            <p className="font-bold text-[#c8102e] admin-dark:text-[#f4a3ae]">
              Couldn&apos;t verify admin access
            </p>
            <p className="mt-1 text-sm text-slate-500 admin-dark:text-[#a1a1aa]">
              {gate.error}
            </p>
            <button
              type="button"
              onClick={gate.retry}
              className="mt-6 inline-block rounded-xl bg-[#c8102e] px-6 py-3 font-semibold text-white shadow-md transition hover:bg-[#a60d26] admin-dark:bg-[#d61532] admin-dark:hover:bg-[#c8102e]"
            >
              Try again
            </button>
            <Link
              href="/"
              className="mt-3 block text-sm font-semibold text-slate-500 underline underline-offset-2 hover:text-[#c8102e]"
            >
              Back to Website
            </Link>
          </div>
        </div>
      );
    }
    return gate.denied ? (
      <div data-admin-theme={theme} className="flex min-h-screen items-center justify-center bg-[#f6f6f8] px-4 admin-dark:bg-[#09090b]">
        <div className="max-w-md rounded-2xl border border-[#eaeaea] bg-white p-8 text-center shadow-lg admin-dark:border-[#2a2a2f] admin-dark:bg-[#141416]">
          <p className="font-bold text-[#c8102e] admin-dark:text-[#f4a3ae]">Administrators only</p>
          <p className="mt-1 text-sm text-slate-500 admin-dark:text-[#a1a1aa]">
            The Admin Panel is restricted to authorized administrators.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-xl bg-[#c8102e] px-6 py-3 font-semibold text-white shadow-md transition hover:bg-[#a60d26] admin-dark:bg-[#d61532] admin-dark:hover:bg-[#c8102e]"
          >
            Back to Website
          </Link>
        </div>
      </div>
    ) : (
      <AccessLoading label="Checking administrator access…" />
    );
  }

  const visibleNav = ADMIN_NAV.filter((item) =>
    hasControlAccess(gate.role, gate.permissions, item.href),
  );

  const isActive = (href: string) =>
    href === "/admin"
      ? pathname === "/admin"
      : pathname === href || pathname.startsWith(href + "/");

  // Route-level RBAC with parent → subtree inheritance (shared helper —
  // same check as AdminShell and the exam API pairs). Only enforced once
  // the gate resolves; unknown routes fail closed (denied).
  const isDeniedByRole =
    gate.ready && !hasControlAccess(gate.role, gate.permissions, pathname);

  async function handleLogout() {
    try {
      if (user) {
        const token = await user.getIdToken();
        await fetch("/api/admin/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } catch {
      // Always sign out even if the log call fails.
    }
    await signOut();
    router.replace("/");
  }

  return (
    <div
      data-admin-theme={theme}
      className="flex min-h-screen flex-col overflow-x-hidden bg-[#f6f6f8] admin-dark:bg-[#09090b]"
    >
      {/* Premium Navy Header — clean white / light-blue surface */}
      <header className="sticky top-0 z-50 border-b border-[#eaeaea] bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80 shadow-sm admin-dark:border-[#2a2a2f] admin-dark:bg-[#17171a]/95">
        <nav className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6 xl:gap-3">
          <div className="flex items-center gap-3">
            {/* Hamburger — opens left-side drawer on all screen sizes (laptop, tablet, mobile and desktop) */}
            <button
              type="button"
              data-no-global-loader
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setMenuOpen((open) => !open);
              }}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#eaeaea] bg-[#fafafa] text-[#c8102e] transition hover:border-[#f4a3ae] hover:bg-[#f5f5f7] focus:outline-none focus:ring-2 focus:ring-[#c8102e]/20 admin-dark:border-[#2a2a2f] admin-dark:bg-[#1f1f23] admin-dark:text-[#f4a3ae] admin-dark:hover:bg-[#c8102e]"
            >
              {menuOpen ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" strokeLinecap="round">
                  <path d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" strokeLinecap="round">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
            <Link href="/admin" aria-label="MediSpark Admin" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111113] text-white shadow-md admin-dark:bg-[#d61532]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3 12h18" />
                  <path d="M12 3a13.5 13.5 0 0 1 0 18a13.5 13.5 0 0 1 0-18Z" />
                </svg>
              </span>
              <span className="whitespace-nowrap text-base font-extrabold tracking-tight text-[#111113] admin-dark:text-white xl:text-lg">
                Medi<span className="text-[#d61532] admin-dark:text-[#f4a3ae]">Spark</span>
                <span className="ml-2 rounded-full border border-[#dcdce1] bg-[#f5f5f7] px-2 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wider text-[#c8102e] admin-dark:border-[#2a2a2f] admin-dark:bg-[#1f1f23] admin-dark:text-[#f4a3ae]">
                  Admin
                </span>
              </span>
            </Link>
          </div>

          {/* Desktop nav — cohesive crimson active highlight (xl+ only) */}
          <ul className="hidden items-center gap-1 xl:flex">
            {visibleNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`rounded-xl px-2.5 py-2 text-[13px] font-semibold transition xl:px-3 xl:text-sm ${
                    isActive(item.href)
                      ? "bg-[#c8102e] text-white shadow-md shadow-[#111113]/15 admin-dark:bg-[#d61532] admin-dark:text-white"
                      : "text-slate-600 hover:bg-[#f5f5f7] hover:text-[#c8102e] admin-dark:text-[#a1a1aa] admin-dark:hover:bg-[#1f1f23] admin-dark:hover:text-[#f4a3ae]"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="flex shrink-0 items-center gap-2">
            <AdminThemeToggle />
            <Link
              href="/"
              className="hidden whitespace-nowrap rounded-xl border border-[#eaeaea] bg-[#fafafa] px-3 py-2 text-[13px] font-semibold text-[#c8102e] transition hover:border-[#f4a3ae] hover:bg-[#f5f5f7] sm:inline-block xl:px-3.5 xl:text-sm admin-dark:border-[#2a2a2f] admin-dark:bg-[#1f1f23] admin-dark:text-[#f4a3ae] admin-dark:hover:bg-[#c8102e]"
            >
              View Website
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="whitespace-nowrap rounded-xl bg-[#c8102e] px-3 py-2 text-[13px] font-semibold text-white shadow-md shadow-[#111113]/20 transition hover:bg-[#a60d26] active:scale-[0.98] xl:px-3.5 xl:text-sm admin-dark:bg-[#d61532] admin-dark:hover:bg-[#c8102e]"
            >
              Logout
            </button>
          </div>
        </nav>

      </header>

      {/* Left-side navigation drawer — rendered outside the sticky header so it can
          cover the full viewport as a proper side drawer (parent backdrop-filter
          would otherwise trap position:fixed). Slides in from the LEFT, part-width
          only (280–340px), never full-screen. */}
      <div
        aria-hidden={!menuOpen}
        className={`fixed inset-0 z-[60] ${menuOpen ? "" : "pointer-events-none"}`}
      >
        {/* Subtle overlay — keeps main page visible beside the drawer; click to close */}
        <button
          type="button"
          aria-label="Close menu"
          data-no-global-loader
          tabIndex={menuOpen ? 0 : -1}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setMenuOpen(false);
          }}
          className={`absolute inset-0 bg-black/30 backdrop-blur-[1px] transition-opacity duration-300 ${
            menuOpen ? "opacity-100" : "opacity-0"
          }`}
        />
        {/* Drawer panel — fixed width on desktop/tablet, wider-but-bounded on mobile */}
        <aside
          role="dialog"
          aria-modal="false"
          aria-label="Admin navigation"
          className={`absolute left-0 top-0 z-10 flex h-full w-[85vw] max-w-[340px] flex-col overflow-y-auto border-r border-[var(--admin-card-border)] bg-[#111113] shadow-2xl transition-transform duration-300 ease-out ${
            menuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
            <span className="text-sm font-extrabold tracking-tight text-white">Menu</span>
            <button
              type="button"
              aria-label="Close menu"
              data-no-global-loader
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setMenuOpen(false);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" strokeLinecap="round">
                <path d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto px-3 py-4">
            {/* HOME — completely separate and appears first */}
            {(() => {
              const homeItem = visibleNav.find((i) => i.href === "/admin");
              const managementItems = visibleNav.filter((i) => i.href !== "/admin");
              return (
                <>
                  {homeItem && (
                    <Link
                      href={homeItem.href}
                      aria-current={isActive(homeItem.href) ? "page" : undefined}
                      className={`block rounded-xl px-4 py-3 text-sm font-semibold transition ${
                        isActive(homeItem.href)
                          ? "bg-[#d61532] text-white shadow-md"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {homeItem.label}
                    </Link>
                  )}
                  {/* MANAGEMENT — visual heading only, not clickable */}
                  <p className="px-4 pb-2 pt-5 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    MANAGEMENT
                  </p>
                  <ul className="space-y-1">
                    {managementItems.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={isActive(item.href) ? "page" : undefined}
                          className={`block rounded-xl px-4 py-3 text-sm font-semibold transition ${
                            isActive(item.href)
                              ? "bg-[#d61532] text-white shadow-md"
                              : "text-slate-300 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              );
            })()}
          </nav>
        </aside>
      </div>

      <main className="flex-1">
        {isDeniedByRole ? (
          <div className="mx-auto max-w-lg px-4 py-16 text-center sm:px-6">
            <div className="rounded-2xl border border-yellow-500/20 bg-yellow-500/10 p-8 admin-dark:border-yellow-500/20 admin-dark:bg-yellow-500/10">
              <p className="text-lg font-extrabold text-yellow-700 admin-dark:text-yellow-300">Access denied for your role</p>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600 admin-dark:text-slate-400">
                Your current role (<span className="font-bold capitalize">{gate.role ?? "unknown"}</span>) does not have permission to access{" "}
                <span className="font-mono text-xs font-bold text-[#c8102e] admin-dark:text-[#f4a3ae]">{pathname}</span>. Teacher accounts are limited to Course Content, Public Exam, Q&A and Result controls.
              </p>
              <Link
                href="/admin"
                className="mt-6 inline-block rounded-xl bg-[#c8102e] px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-[#a60d26] admin-dark:bg-[#d61532]"
              >
                Back to Admin Home
              </Link>
            </div>
          </div>
        ) : (
          children
        )}
      </main>

      <footer className="border-t border-[#eaeaea] bg-white px-4 py-6 text-center text-xs font-medium text-slate-500 sm:px-6 admin-dark:border-[#2a2a2f] admin-dark:bg-[#17171a] admin-dark:text-[#a1a1aa]">
        MediSpark Admin Panel — Premium Navy Smart Dashboard
      </footer>
    </div>
  );
}

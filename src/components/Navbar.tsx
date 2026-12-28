"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import { loginHref } from "@/lib/nav-links";
import { useAuth } from "@/lib/auth-context";
import { useExamLock } from "@/components/exam/ExamLockContext";
import { useVisibleInterval } from "@/lib/use-visible-interval";
import {
  DEFAULT_NAVBAR_CONFIG,
  NAVBAR_SECTION_FALLBACKS,
  type NavbarConfig,
} from "@/lib/navbar-constants";

const PRIMARY_NAV_KEYS = new Set(["home", "dashboard", "courses", "public-exam", "qa"]);

const MENU_ITEM_ICONS: Record<string, React.ReactNode> = {
  qa: (
    <svg
      aria-hidden
      className="h-4 w-4 shrink-0 text-primary-500"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
    >
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      <path d="M9.7 9.3a2.4 2.4 0 0 1 4.7.7c0 1.6-2.4 2.1-2.4 3.4" />
      <circle cx="12" cy="16.4" r="0.4" fill="currentColor" />
    </svg>
  ),
};

export default function Navbar({ config }: { config?: NavbarConfig }) {
  const router = useRouter();
  const pathname = usePathname();
  const settings = config ?? DEFAULT_NAVBAR_CONFIG;
  const { user } = useAuth();
  const { isLocked, requestExit } = useExamLock();
  const actionHref = user ? "/dashboard" : loginHref;
  const actionLabel = user ? "Dashboard" : "Login";
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    const frame = window.requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Close the dropdown on route change.
  useEffect(() => {
    const timer = window.setTimeout(() => setMenuOpen(false), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  const userUid = user?.uid ?? null;
  const loadUnread = useCallback(async () => {
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/notifications?count=1", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json().catch(() => null)) as {
        unreadCount?: unknown;
      } | null;
      const count = Number(data?.unreadCount ?? 0) || 0;
      setUnreadCount(count);
    } catch {
      // Keep the last known state — never flash a stale dot on errors.
    }
  }, [user]);

  useVisibleInterval(loadUnread, userUid ? 10 * 60 * 1000 : 0);

  useEffect(() => {
    if (!userUid || !user) return;
    void loadUnread();
    const onRead = (event: Event) => {
      const detail = (event as CustomEvent<{ unreadCount?: unknown }>).detail;
      if (detail && typeof detail.unreadCount === "number") {
        setUnreadCount(detail.unreadCount);
      } else {
        void loadUnread();
      }
    };
    const onFocus = () => {
      if (document.visibilityState === "visible") void loadUnread();
    };
    window.addEventListener("medispark:notifications-read", onRead as EventListener);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("medispark:notifications-read", onRead as EventListener);
      window.removeEventListener("focus", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- user is stable per uid; refetch on account switch only
  }, [userUid]);

  if (!settings.showNavbar) return null;

  const menuItems = settings.items
    .filter((item) => item.isActive)
    .map((item) => ({
      ...item,
      href: item.href ?? NAVBAR_SECTION_FALLBACKS[item.key] ?? null,
    }));

  const desktopPrimary = menuItems.filter(
    (item) => item.href && PRIMARY_NAV_KEYS.has(item.key),
  );
  const desktopMore = menuItems.filter(
    (item) => !PRIMARY_NAV_KEYS.has(item.key),
  );

  function isItemActive(href: string): boolean {
    if (href.startsWith("/#") || href.startsWith("http")) return false;
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  }

  async function goToSection(hashHref: string) {
    const sectionId = hashHref.slice(2);
    if (window.location.pathname !== "/") {
      await router.push("/");
    }
    const scroll = () =>
      document.getElementById(sectionId)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    for (let attempt = 0; attempt < 50; attempt++) {
      if (document.getElementById(sectionId)) {
        scroll();
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  function isSectionLink(href: string): boolean {
    return /^\/#[\w-]+$/.test(href);
  }

  function handleGuardedNav(
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) {
    if (!isLocked) return;
    e.preventDefault();
    e.stopPropagation();
    if (isSectionLink(href)) {
      requestExit(() => {
        void goToSection(href);
      });
    } else {
      const url = href.startsWith("http") ? href : window.location.origin + href;
      requestExit(() => {
        window.location.href = url;
      });
    }
  }

  function onMenuItemClick(
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) {
    if (isLocked) {
      event.preventDefault();
      event.stopPropagation();
      if (isSectionLink(href)) {
        requestExit(() => void goToSection(href));
      } else {
        const url = href.startsWith("http") ? href : window.location.origin + href;
        requestExit(() => {
          window.location.href = url;
        });
      }
      return;
    }
    if (isSectionLink(href)) {
      event.preventDefault();
      void goToSection(href);
      setMenuOpen(false);
      return;
    }
    setMenuOpen(false);
  }

  const dropdownItems = (
    <div
      role="menu"
      aria-label="Menu"
      className="absolute right-0 top-full z-50 mt-2 max-h-[70vh] min-w-56 overflow-y-auto rounded-2xl border border-ink/10 bg-dark-950/95 p-2 shadow-2xl shadow-black/30 backdrop-blur-xl"
    >
      {menuItems.map((item) =>
        item.href ? (
          <Link
            key={item.key}
            href={item.href}
            role="menuitem"
            onClick={(event) => onMenuItemClick(event, item.href as string)}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              isItemActive(item.href)
                ? "bg-primary-500/10 text-primary-400"
                : "text-neutral-300 hover:bg-ink/5 hover:text-heading"
            } ${PRIMARY_NAV_KEYS.has(item.key) ? "md:hidden" : ""}`}
          >
            {MENU_ITEM_ICONS[item.key]}
            <span>{item.label}</span>
          </Link>
        ) : (
          <span
            key={item.key}
            role="menuitem"
            aria-disabled="true"
            className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-neutral-500"
          >
            {item.label}
            <span className="rounded-full border border-ink/10 bg-ink/5 px-2 py-0.5 text-[10px] font-semibold text-neutral-500">
              Soon
            </span>
          </span>
        ),
      )}
    </div>
  );

  return (
    <header
      className={`sticky top-0 z-50 border-b border-ink/10 bg-dark-950/85 backdrop-blur-xl transition-all duration-300 supports-[backdrop-filter]:bg-dark-950/70 ${
        scrolled ? "shadow-[0_10px_30px_-16px_rgb(0_0_0/0.35)]" : ""
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          onClick={(e) => handleGuardedNav(e, "/")}
          className="flex shrink-0 items-center transition-opacity duration-200 hover:opacity-90"
          aria-label="MediSpark Academy home"
        >
          <Logo size="default" />
        </Link>

        {/* Desktop primary navigation */}
        <div className="hidden items-center gap-0.5 md:flex">
          {desktopPrimary.map((item) =>
            item.href ? (
              <Link
                key={item.key}
                href={item.href}
                onClick={(e) => {
                  if (isLocked) {
                    handleGuardedNav(e, item.href as string);
                    return;
                  }
                  if (isSectionLink(item.href as string)) {
                    e.preventDefault();
                    void goToSection(item.href as string);
                  }
                }}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  isItemActive(item.href)
                    ? "bg-primary-500/10 text-primary-400"
                    : "text-neutral-400 hover:bg-ink/5 hover:text-heading"
                }`}
              >
                {item.label}
              </Link>
            ) : null,
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            href="/dashboard/notifications"
            aria-label="Notifications"
            onClick={(e) => handleGuardedNav(e, "/dashboard/notifications")}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-ink/10 bg-ink/[0.04] text-neutral-400 transition hover:border-primary-500/40 hover:bg-primary-500/10 hover:text-heading"
          >
            <svg
              className="h-[18px] w-[18px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
            >
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            {userUid && unreadCount !== null && unreadCount > 0 && (
              <span
                className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-dark-950"
                aria-label={`${unreadCount} unread notifications`}
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Link>

          {settings.showThemeToggle && <ThemeToggle />}

          {settings.showLoginButton && (
            <Link
              href={actionHref}
              onClick={(e) => handleGuardedNav(e, actionHref)}
              title={user ? "Dashboard" : undefined}
              aria-label={user ? "Dashboard" : undefined}
              className={
                user
                  ? "flex items-center gap-2 rounded-xl bg-primary-600 py-1.5 pl-1.5 pr-3 text-sm font-semibold text-white shadow-lg shadow-primary-900/25 transition hover:bg-primary-700 active:scale-[0.98]"
                  : "flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-primary-900/25 transition hover:bg-primary-700 active:scale-[0.98]"
              }
            >
              {user ? (
                <>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-xs font-bold">
                    {(user.displayName || user.email || "M").charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden sm:inline">Dashboard</span>
                </>
              ) : (
                <>
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    viewBox="0 0 24 24"
                  >
                    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <span>{actionLabel}</span>
                </>
              )}
            </Link>
          )}

          {/* Mobile menu trigger */}
          {settings.showMoreMenu && (
            <div className="relative md:hidden">
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-label="Menu"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
                  menuOpen
                    ? "border-primary-500/40 bg-primary-500/10 text-heading"
                    : "border-ink/10 bg-ink/[0.04] text-neutral-400 hover:border-primary-500/40 hover:bg-primary-500/10 hover:text-heading"
                }`}
              >
                <svg
                  className="h-[18px] w-[18px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  viewBox="0 0 24 24"
                >
                  {menuOpen ? (
                    <path d="M6 6l12 12M18 6L6 18" />
                  ) : (
                    <path d="M4 7h16M4 12h16M4 17h16" />
                  )}
                </svg>
              </button>
              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setMenuOpen(false)}
                    aria-hidden="true"
                  />
                  {dropdownItems}
                </>
              )}
            </div>
          )}

          {/* Desktop "More" menu for secondary links */}
          {settings.showMoreMenu && desktopMore.length > 0 && (
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-label="More navigation"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
                  menuOpen
                    ? "border-primary-500/40 bg-primary-500/10 text-heading"
                    : "border-ink/10 bg-ink/[0.04] text-neutral-400 hover:border-primary-500/40 hover:bg-primary-500/10 hover:text-heading"
                }`}
              >
                <svg
                  className="h-[18px] w-[18px]"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden
                >
                  <circle cx="5" cy="12" r="1.8" />
                  <circle cx="12" cy="12" r="1.8" />
                  <circle cx="19" cy="12" r="1.8" />
                </svg>
              </button>
              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setMenuOpen(false)}
                    aria-hidden="true"
                  />
                  {dropdownItems}
                </>
              )}
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}

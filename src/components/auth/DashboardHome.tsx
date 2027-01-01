"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ProfileCard from "@/components/dashboard/ProfileCard";
import DashboardSectionCard from "@/components/dashboard/DashboardSectionCard";
import AccessPermissionModal from "@/components/dashboard/AccessPermissionModal";
import EnrolledCoursesList from "@/components/dashboard/EnrolledCoursesList";
import {
  dashboardSections,
  renderDashboardIcon,
  type DashboardSection,
} from "@/lib/dashboard";
import type { DashboardCard } from "@/lib/dashboard-cards";
import { useAuth } from "@/lib/auth-context";
import { AccessLoading } from "@/components/auth/AccessGuard";
import AdminHold, { useIsAdmin } from "@/components/admin/AdminHold";

/** Sections a registered student may open WITHOUT any course enrollment. */
const ENROLLMENT_FREE_SECTIONS = new Set([
  "/dashboard/profile",
  "/dashboard/exam-result",
]);

/** Required square-card order on My Dashboard. */
const SQUARE_CARD_HREFS = [
  "/dashboard/exam-result",
  "/dashboard/favourites",
  "/dashboard/continue-learning",
  "/dashboard/course-progress",
];

/** Cards that are never rendered in the square-card grid. */
const HIDDEN_CARD_HREFS = new Set([
  "/dashboard/enrolled-courses",
  "/dashboard/recently-viewed",
]);

function cardToSection(card: DashboardCard): DashboardSection {
  return {
    title: card.title,
    description: card.description,
    href: card.href,
    icon: renderDashboardIcon(card.icon),
  };
}

export default function DashboardHome({
  adminControls = false,
}: {
  /** Admin Panel only — enables press & hold Edit/Remove on each card. */
  adminControls?: boolean;
} = {}) {
  const router = useRouter();
  const { user, profile, access, authLoading, profileLoading, configured } =
    useAuth();
  const [permissionOpen, setPermissionOpen] = useState(false);
  const isAdmin = useIsAdmin();
  const showHold = adminControls && isAdmin;
  // null = loading; [] would mean the DB has no active cards.
  const [cards, setCards] = useState<DashboardCard[] | null>(null);

  // Live dashboard cards — admin manages these via Dashboard Control.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/dashboard-cards", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("failed"))))
      .then((data: { cards?: DashboardCard[] }) => {
        if (!cancelled) setCards(Array.isArray(data.cards) ? data.cards : []);
      })
      .catch(() => {
        if (!cancelled) setCards([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (authLoading || !configured) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!profileLoading && !profile) {
      router.replace("/register");
    }
  }, [user, profile, profileLoading, authLoading, configured, router]);

  if (authLoading || profileLoading || !user || !profile || cards === null) {
    return <AccessLoading label="Loading your dashboard..." />;
  }

  // Registered + no enrolled course → every course-dependent card opens the
  // Access Permission Card instead of its page. The user stays logged in.
  const hasEnrollment = access.hasEnrollment;

  const sections: DashboardSection[] = (
    cards.length > 0
      ? cards.map(cardToSection)
      : dashboardSections
  )
    .filter((section) => !HIDDEN_CARD_HREFS.has(section.href))
    // Keep the four required cards first in their exact order; any custom
    // admin cards follow in their existing relative order.
    .sort((a, b) => {
      const rank = (href: string) => {
        const index = SQUARE_CARD_HREFS.indexOf(href);
        return index === -1 ? SQUARE_CARD_HREFS.length : index;
      };
      return rank(a.href) - rank(b.href);
    });

  return (
    <main className="flex-1 bg-dark-950">
      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <ProfileCard
          name={profile.fullName}
          studentId={profile.studentId}
          avatarUrl={profile.profilePictureUrl}
        />

        {!hasEnrollment && (
          <p className="mt-6 rounded-xl border border-yellow-500/30 bg-yellow-500/10 px-4 py-3 text-center text-xs font-semibold text-yellow-200/80">
            You are not enrolled in any course yet — enroll to unlock all
            dashboard features.
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {sections.map((section) => {
            const locked = !hasEnrollment && !ENROLLMENT_FREE_SECTIONS.has(section.href);
            const cardNode = (
              <DashboardSectionCard
                key={section.href}
                section={section}
                locked={locked}
                onLockedClick={() => setPermissionOpen(true)}
              />
            );
            if (!showHold) return cardNode;
            return (
              <AdminHold
                key={`${section.href}-hold`}
                isAdmin
                editHref="/admin/dashboard-control/manage"
                removeKind="dashboard-card"
                removeId={section.href.replace("/dashboard/", "")}
                label={section.title}
              >
                {cardNode}
              </AdminHold>
            );
          })}
        </div>

        <div className="mt-8">
          <div className="relative flex w-full items-center gap-4 rounded-2xl border border-primary-600/25 bg-gradient-to-r from-primary-600/[0.07] via-dark-900 to-dark-900 p-5 text-left shadow-sm sm:gap-5 sm:p-6">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-600/10 text-primary-500 sm:h-14 sm:w-14 sm:rounded-2xl">
              <svg
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                viewBox="0 0 24 24"
              >
                <path d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
              </svg>
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-bold leading-snug text-heading sm:text-lg">
                My Enrolled Courses
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-neutral-300 sm:text-sm">
                Your enrolled courses and learning access.
              </p>
            </div>
          </div>

          <EnrolledCoursesList embedded />
        </div>
      </section>

      <AccessPermissionModal
        open={permissionOpen}
        onClose={() => setPermissionOpen(false)}
      />
    </main>
  );
}

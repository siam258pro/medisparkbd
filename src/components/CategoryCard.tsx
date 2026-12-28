"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

type CategoryCardProps = {
  href: string;
  title: string;
  description?: string;
  icon?: ReactNode;
  image?: string | null;
  categoryId?: string | null;
  categorySlug?: string | null;
  initialCount?: number | null;
};

function formatAvailability(count: number): string {
  if (count === 0) return "No Course Is Available Now";
  if (count === 1) return "1 Course Is Available Now";
  return `${count} Courses Are Available Now`;
}

/**
 * Course category card — icon on the LEFT, course name beside it,
 * "Explore Course" below with a small centered arrow icon underneath.
 * The entire card is clickable.
 */
export default function CategoryCard({
  href,
  title,
  icon,
  image,
  categoryId,
  categorySlug,
  initialCount,
}: CategoryCardProps) {
  const [count, setCount] = useState<number | null>(initialCount ?? null);

  useEffect(() => {
    // If no category identifiers, nothing to fetch (e.g. static fallback cards).
    if (!categoryId && !categorySlug) return;
    
    const loadCount = async () => {
      try {
        const res = await fetch("/api/courses/category-counts", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          counts: Record<string, number>;
          slugCounts: Record<string, number>;
        };
        let next: number | null = null;
        if (categoryId && data.counts && data.counts[categoryId] !== undefined) {
          next = data.counts[categoryId];
        } else if (categorySlug && data.slugCounts && data.slugCounts[categorySlug.toLowerCase()] !== undefined) {
          next = data.slugCounts[categorySlug.toLowerCase()];
        } else if (categorySlug && data.slugCounts) {
          const key = Object.keys(data.slugCounts).find((k) =>
            categorySlug.toLowerCase().includes(k) || k.includes(categorySlug.toLowerCase()),
          );
          if (key) next = data.slugCounts[key];
        }
        if (next !== null) setCount(next);
      } catch {
        // Keep previous count on error.
      }
    };

    // No background polling at all — SSR initialCount is the primary source.
    // Refetch ONLY on tab-focus to catch changes if the user left the tab open.
    const onFocus = () => {
      if (document.visibilityState === "visible") void loadCount();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [categoryId, categorySlug]);

  return (
    <Link
      href={href}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-ink/10 bg-dark-900 p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary-500/35 hover:shadow-xl hover:shadow-primary-900/10 active:scale-[0.99] sm:p-6"
    >
      <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-primary-600/[0.06] blur-2xl transition duration-300 group-hover:bg-primary-600/10" />

      <div className="relative flex items-center gap-3.5">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-ink/10"
          />
        ) : (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-600/10 text-primary-500 transition duration-300 group-hover:bg-primary-600 group-hover:text-white">
            {icon ?? null}
          </span>
        )}
        <h2 className="font-display text-base font-bold leading-snug tracking-tight text-heading transition duration-300 group-hover:text-primary-400 sm:text-lg">
          {title}
        </h2>
      </div>

      <div className="relative mt-4 flex items-center gap-2 text-[13px] font-medium">
        {count === null ? (
          <>
            <span className="relative flex h-2 w-2 shrink-0 rounded-full bg-neutral-500" />
            <span className="text-neutral-500">Loading...</span>
          </>
        ) : count === 0 ? (
          <>
            <span className="relative flex h-2 w-2 shrink-0 rounded-full bg-red-500" />
            <span className="text-red-400">{formatAvailability(count)}</span>
          </>
        ) : (
          <>
            <span className="relative flex h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
            <span className="text-emerald-400">{formatAvailability(count)}</span>
          </>
        )}
      </div>

      <div className="relative mt-5">
        <span className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary-900/25 transition duration-300 group-hover:bg-primary-700">
          Explore Course
          <svg
            className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
        </span>
      </div>
    </Link>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { findActiveAdminNav } from "@/lib/admin-nav";

export function AdminBreadcrumbs({ className = "" }: { className?: string }) {
  const pathname = usePathname();
  const active = findActiveAdminNav(pathname);

  if (active.breadcrumbs.length <= 1) return null;

  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500 admin-dark:text-[#a1a1aa]">
        {active.breadcrumbs.slice(0, -1).map((crumb, index) => (
          <li key={crumb.href + index} className="flex items-center gap-1.5">
            <Link href={crumb.href} className="transition hover:text-[#d61532] admin-dark:hover:text-[#f4a3ae]">
              {crumb.label}
            </Link>
            <span aria-hidden className="text-slate-400">/</span>
          </li>
        ))}
        <li aria-current="page" className="text-[#111113] admin-dark:text-slate-200">
          {active.breadcrumbs[active.breadcrumbs.length - 1].label}
        </li>
      </ol>
    </nav>
  );
}

export default function AdminPageHeader({
  title,
  description,
  back = false,
}: {
  title: string;
  description?: string;
  back?: boolean;
}) {
  void back;
  return (
    <header className="animate-fade-up">
      <AdminBreadcrumbs />
      <div className="mt-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111113] transition-colors duration-300 sm:text-3xl admin-dark:text-white">
            {title}
          </h1>
          {description && (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500 transition-colors duration-300 admin-dark:text-[#a1a1aa]">
              {description}
            </p>
          )}
        </div>
      </div>
    </header>
  );
}

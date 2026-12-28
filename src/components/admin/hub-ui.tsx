import Link from "next/link";
import type { ReactNode } from "react";

/** Premium Navy Smart Card — unified across all admin hubs */
export function ManagementCard({
  href,
  title,
  description,
  icon,
}: {
  href: string;
  title: string;
  description: string;
  icon?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-2xl border border-[#eaeaea] bg-white p-5 shadow-sm shadow-[#111113]/5 transition-all duration-200 hover:-translate-y-1 hover:border-[#f4a3ae] hover:shadow-md hover:shadow-[#111113]/10 active:scale-[0.99] sm:p-6 admin-dark:border-[#2a2a2f] admin-dark:bg-[#141416] admin-dark:shadow-black/20 admin-dark:hover:border-[#d61532]"
    >
      {icon && (
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f5f5f7] text-[#c8102e] ring-1 ring-[#eaeaea] transition group-hover:bg-[#c8102e] group-hover:text-white group-hover:ring-[#c8102e] admin-dark:bg-[#17171a] admin-dark:text-[#f4a3ae] admin-dark:ring-[#2a2a2f] admin-dark:group-hover:bg-[#d61532] admin-dark:group-hover:text-white">
          {icon}
        </span>
      )}
      <span className="mt-3 block text-base font-extrabold text-[#111113] transition group-hover:text-[#c8102e] admin-dark:text-white admin-dark:group-hover:text-[#f4a3ae]">
        {title}
      </span>
      <span className="mt-1 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-500 sm:text-sm admin-dark:text-[#a1a1aa]">
        {description}
      </span>
      <span className="mt-4 inline-flex items-center gap-1 self-start text-[11px] font-bold uppercase tracking-wide text-[#d61532] transition group-hover:text-[#c8102e] admin-dark:text-[#f4a3ae] admin-dark:group-hover:text-[#dcdce1]">
        Manage <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
}

export function HubHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <header>
      <p className="text-xs font-bold uppercase tracking-widest text-[#d61532] admin-dark:text-[#f4a3ae]">
        {eyebrow}
      </p>
      <h1 className="mt-2 text-2xl font-extrabold text-[#111113] sm:text-3xl admin-dark:text-white">
        {title}
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500 admin-dark:text-[#a1a1aa]">
        {description}
      </p>
    </header>
  );
}

const chevron = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-4 w-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="m9 18 6-6-6-6" />
  </svg>
);

export const CardChevron = () => chevron;

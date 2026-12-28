import Link from "next/link";
import type { AdminCategory } from "@/lib/admin-nav";
import { ArrowUpRightIcon } from "@/components/admin/icons";

export default function AdminCategoryPage({
  category,
}: {
  category: AdminCategory;
}) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Category intro — Navy */}
      <div className="flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#c8102e] text-white shadow-lg shadow-[#111113]/20 ring-1 ring-[#111113]/10 admin-dark:bg-[#d61532]">
          <category.icon className="h-7 w-7" />
        </span>
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold tracking-tight text-[#111113] transition-colors duration-300 sm:text-2xl admin-dark:text-white">
            {category.name} Management
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 admin-dark:text-[#a1a1aa]">
            {category.description}
          </p>
        </div>
      </div>

      {/* Sub-section cards — Unified Smart Card */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {category.subsections.map((sub) => (
          <Link
            key={sub.href + sub.label}
            href={sub.href}
            className="group flex items-center justify-between gap-3 rounded-2xl border border-[#eaeaea] bg-white px-5 py-4 shadow-sm shadow-[#111113]/5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#f4a3ae] hover:shadow-md hover:shadow-[#111113]/10 admin-dark:border-[#2a2a2f] admin-dark:bg-[#141416] admin-dark:shadow-black/20 admin-dark:hover:border-[#d61532]"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold text-[#111113] transition group-hover:text-[#c8102e] admin-dark:text-white admin-dark:group-hover:text-[#f4a3ae]">
                {sub.label}
              </span>
              <span className="mt-0.5 block text-xs text-slate-400 admin-dark:text-[#a1a1aa]">
                Manage {sub.label.toLowerCase()}
              </span>
            </span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#f5f5f7] text-[#c8102e] ring-1 ring-[#eaeaea] transition group-hover:bg-[#c8102e] group-hover:text-white group-hover:ring-[#c8102e] admin-dark:bg-[#17171a] admin-dark:text-[#f4a3ae] admin-dark:ring-[#2a2a2f] admin-dark:group-hover:bg-[#d61532]">
              <ArrowUpRightIcon className="h-4 w-4" />
            </span>
          </Link>
        ))}
      </div>

      {/* Coming soon note */}
      <p className="mt-10 rounded-2xl border border-dashed border-[#dcdce1] bg-[#fafafa]/70 px-5 py-4 text-center text-xs leading-relaxed text-slate-500 admin-dark:border-[#2a2a2f] admin-dark:bg-[#141416]/60 admin-dark:text-[#a1a1aa]">
        These sections are part of the new Website Control Center. Data
        management will be connected to MySQL in upcoming steps — website
        content will then update live from this panel.
      </p>
    </section>
  );
}

import type { SVGProps } from "react";
import {
  WHY_CARD_DEFINITIONS,
  fetchHomeCards,
  type HomeCard,
} from "@/lib/home-cards";
import { fetchStudentsGuidedCount } from "@/lib/glance-stats";
import SectionHeading, { SparkIcon } from "@/components/home/SectionHeading";

type Benefit = {
  key: string;
  title: string;
  description: string;
  Icon: (props: SVGProps<SVGSVGElement>) => React.JSX.Element;
  value?: string;
};

function UsersIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
    </svg>
  );
}

function BookIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
    </svg>
  );
}

function ExamIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6M9 8h2m-6.75 12h13.5a1.5 1.5 0 001.5-1.5V5.25a1.5 1.5 0 00-1.5-1.5H12L9 6H5.25A1.5 1.5 0 003 7.5v13.5a1.5 1.5 0 001.5 1.5z" />
    </svg>
  );
}

function ChatIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 01-.825-.242m9.345-8.334a2.126 2.126 0 00-.476-.095 48.64 48.64 0 00-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0011.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
    </svg>
  );
}

function DocumentIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
    </svg>
  );
}

function ChartIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
    </svg>
  );
}

function GiftIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 11.25v8.25a1.5 1.5 0 01-1.5 1.5H5.25a1.5 1.5 0 01-1.5-1.5v-8.25M12 4.875A2.625 2.625 0 109.375 7.5H12m0-2.625V7.5m0-2.625A2.625 2.625 0 1114.625 7.5H12m0 0V21m-8.625-9.75h18c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125h-18c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
    </svg>
  );
}

const iconRegistry: Record<
  string,
  (props: SVGProps<SVGSVGElement>) => React.JSX.Element
> = {
  users: UsersIcon,
  book: BookIcon,
  exam: ExamIcon,
  chat: ChatIcon,
  document: DocumentIcon,
  chart: ChartIcon,
  gift: GiftIcon,
};

export default async function WhyMediSpark() {
  const [records, studentsGuided] = await Promise.all([
    fetchHomeCards("why"),
    fetchStudentsGuidedCount(),
  ]);
  const byKey = new Map<string, HomeCard>(
    records.map((record) => [record.key, record]),
  );
  const guidedCount = studentsGuided > 0 ? studentsGuided : 84;

  const benefits: Benefit[] = WHY_CARD_DEFINITIONS.flatMap((definition) => {
    const record = byKey.get(definition.key);
    if (record && !record.isActive) return [];
    return [
      {
        key: definition.key,
        title: record?.title || definition.title,
        description: record?.description || definition.description,
        Icon: iconRegistry[record?.icon ?? definition.icon] ?? BookIcon,
        value:
          definition.key === "students-guided"
            ? `${guidedCount.toLocaleString()}+`
            : undefined,
      },
    ];
  });

  return (
    <section className="relative overflow-hidden border-t border-ink/5 bg-dark-950">
      <div className="pointer-events-none absolute inset-0 bg-grid-lines opacity-60" />
      <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <SectionHeading icon={SparkIcon}>Why You Should Choose MediSpark?</SectionHeading>

        <div className="mx-auto mt-12 grid max-w-5xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {benefits.length === 0 ? (
            <p className="col-span-full rounded-2xl border border-dashed border-ink/15 px-4 py-8 text-center text-sm text-neutral-500">
              Cards will appear here once published by the admin.
            </p>
          ) : (
            benefits.map((benefit) =>
              benefit.value ? (
                <article
                  key={benefit.key}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-primary-500/25 bg-gradient-to-br from-primary-600/15 via-dark-900 to-dark-900 p-6 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-primary-500/50 hover:shadow-lg hover:shadow-primary-900/20 sm:col-span-2 lg:col-span-2"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-600/15 text-primary-400 transition duration-300 group-hover:bg-primary-600 group-hover:text-white">
                      <benefit.Icon className="h-6 w-6" />
                    </span>
                    <p className="font-display text-4xl font-bold leading-none tracking-tight text-heading tabular-nums sm:text-5xl">
                      {benefit.value}
                    </p>
                  </div>
                  <div className="mt-6">
                    <h3 className="text-lg font-bold leading-snug text-heading">
                      {benefit.title}
                    </h3>
                    <p className="mt-1.5 max-w-md text-sm leading-relaxed text-neutral-400">
                      {benefit.description}
                    </p>
                  </div>
                </article>
              ) : (
                <article
                  key={benefit.key}
                  className="group flex items-start gap-4 rounded-2xl border border-ink/10 bg-dark-900 p-5 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-primary-500/35 hover:shadow-lg hover:shadow-primary-900/10"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-600/10 text-primary-500 transition duration-300 group-hover:bg-primary-600 group-hover:text-white">
                    <benefit.Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-bold leading-snug text-heading">
                      {benefit.title}
                    </h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-neutral-400">
                      {benefit.description}
                    </p>
                  </div>
                </article>
              ),
            )
          )}
        </div>
      </div>
    </section>
  );
}

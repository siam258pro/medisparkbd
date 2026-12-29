import Link from "next/link";
import Image from "next/image";
import type { SVGProps } from "react";
import type { HeroSettings } from "@/lib/hero-constants";
import { DEFAULT_HERO_SETTINGS } from "@/lib/hero-constants";
import InstallAppButton from "@/components/pwa/InstallAppButton";

const BANGLA_SUBHEADING =
  "MBBS Academic Learning-এর প্রতিটি ধাপে আপনার শেখার বিশ্বস্ত সঙ্গী।";

function SparkIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3zM19 14l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2zM5 14l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2z" />
    </svg>
  );
}

function AdmissionIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
    </svg>
  );
}

function AcademicIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.46 60.46 0 00-.491-6.347m-15.482 0a50.57 50.57 0 00-2.658-.813A59.905 59.905 0 0112 3.493a59.902 59.902 0 0110.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0112 13.489a50.702 50.702 0 017.74-3.342M6.75 15a.75.75 0 100-1.5.75.75 0 000 1.5zm0 0v-3.675A55.378 55.378 0 0112 8.443m-7.007 11.55A5.981 5.981 0 006.75 15.75v-1.5" />
    </svg>
  );
}

function CheckIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function PulseLine(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 320 48" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M0 26h96l14-16 18 32 16-24 12 8h164" />
    </svg>
  );
}

const SEGMENTS = [
  {
    key: "admission",
    title: "Medical Admission Preparation",
    Icon: AdmissionIcon,
    items: [
      "Medical Admission Test Preparation",
      "Admission-focused courses and examinations",
      "Study materials and preparation resources",
      "Guidance and mentorship for admission candidates",
    ],
  },
  {
    key: "academic",
    title: "MBBS Academic Education",
    Icon: AcademicIcon,
    items: [
      "MBBS academic learning support",
      "Academic courses and examinations",
      "Subject-based study resources",
      "Academic guidance and mentorship for medical students",
    ],
  },
] as const;

export default function Hero({
  hero = DEFAULT_HERO_SETTINGS,
}: {
  hero?: HeroSettings;
}) {
  const headlineLines = hero.headline
    .replace(/\r/g, "")
    .split("\n")
    .filter((line) => line.trim().length > 0);
  const primaryHref = hero.buttonLink || DEFAULT_HERO_SETTINGS.buttonLink;
  const primaryLabel = hero.buttonText || DEFAULT_HERO_SETTINGS.buttonText;

  return (
    <section className="relative overflow-hidden bg-dark-950">
      {hero.backgroundImageUrl && (
        <div className="absolute inset-0">
          <Image
            src={hero.backgroundImageUrl}
            alt=""
            fill
            sizes="100vw"
            className="object-cover"
            priority
          />
          <div className="absolute inset-0 bg-dark-950/90" />
        </div>
      )}

      {/* Refined ambient details */}
      <div className="pointer-events-none absolute inset-0 bg-grid-lines opacity-70 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
      <div className="pointer-events-none absolute -left-48 -top-48 h-[32rem] w-[32rem] rounded-full bg-primary-600/[0.07] blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-0 hidden h-full w-40 opacity-50 lg:block bg-dna" />

      <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          {/* Copy column */}
          <div className="animate-fade-up text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary-600/25 bg-primary-600/[0.07] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-400">
              <SparkIcon className="h-3.5 w-3.5" />
              MediSpark Academy
            </span>

            <h1 className="mt-6 font-display text-[2.25rem] font-extrabold leading-[1.08] tracking-tight text-heading sm:text-5xl lg:text-[3.25rem] xl:text-[3.5rem]">
              {headlineLines.map((line, index) => {
                const isAccentLine =
                  headlineLines.length > 1 && index === headlineLines.length - 1;
                return (
                  <span
                    key={index}
                    className={
                      isAccentLine ? "block text-primary-500" : "block"
                    }
                  >
                    {line}
                  </span>
                );
              })}
            </h1>

            <p
              lang="bn"
              className="mx-auto mt-5 max-w-xl text-base font-semibold leading-relaxed text-heading sm:text-lg lg:mx-0"
            >
              {BANGLA_SUBHEADING}
            </p>

            {hero.description && (
              <p
                lang="bn"
                className="mx-auto mt-3 max-w-xl whitespace-pre-line text-sm leading-relaxed text-neutral-400 sm:text-[15px] lg:mx-0"
              >
                {hero.description}
              </p>
            )}

            <div className="mt-8 inline-flex flex-col items-center gap-3">
              <div className="flex flex-wrap items-center justify-center gap-3">
                {primaryLabel && primaryHref && (
                  <Link
                    href={primaryHref}
                    className="ms-btn-primary px-6 py-3.5 text-[15px]"
                  >
                    {primaryLabel}
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
                    </svg>
                  </Link>
                )}
                <Link href="/dashboard" className="ms-btn-secondary px-6 py-3.5 text-[15px]">
                  Dashboard
                </Link>
              </div>
              <InstallAppButton />
            </div>
          </div>

          {/* Academic pathways visual */}
          <div
            className="animate-fade-up relative"
            style={{ animationDelay: "140ms" }}
          >
            <div className="pointer-events-none absolute -inset-6 -z-10 hidden rounded-[2rem] bg-primary-600/[0.06] blur-2xl sm:block" />

            <div className="relative overflow-hidden rounded-3xl border border-ink/10 bg-dark-900/80 p-3 shadow-[0_24px_60px_-32px_rgb(0_0_0/0.55)] backdrop-blur-sm">
              <div className="pointer-events-none absolute inset-0 bg-medical-cross opacity-70" />
              <div className="relative flex items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-dark-950/60 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white shadow-md shadow-primary-900/30">
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                      <path strokeLinecap="round" d="M12 5v14M5 12h14" />
                    </svg>
                  </span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary-400">
                      MediSpark Academy
                    </p>
                    <p className="text-sm font-semibold text-heading">
                      Academic Pathways
                    </p>
                  </div>
                </div>
                <PulseLine className="hidden h-8 w-28 text-primary-500/70 sm:block" />
              </div>

              <div className="relative mt-3 grid gap-3">
                {SEGMENTS.map(({ key, title, items, Icon }) => (
                  <article
                    key={key}
                    className="group relative rounded-2xl border border-ink/10 bg-dark-950/60 p-4 text-left transition duration-300 hover:border-primary-500/35 hover:bg-dark-950/80 sm:p-5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-600/10 text-primary-500 transition duration-300 group-hover:bg-primary-600 group-hover:text-white">
                        <Icon className="h-5 w-5" />
                      </span>
                      <h2 className="text-[15px] font-bold leading-snug text-heading sm:text-base">
                        {title}
                      </h2>
                    </div>
                    <ul className="mt-4 grid gap-2">
                      {items.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2.5 text-xs leading-relaxed text-neutral-400 sm:text-[13px]"
                        >
                          <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-500" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

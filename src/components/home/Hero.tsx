import Link from "next/link";
import Image from "next/image";
import type { SVGProps } from "react";
import type { HeroSettings } from "@/lib/hero-constants";
import { DEFAULT_HERO_SETTINGS } from "@/lib/hero-constants";
import InstallAppButton from "@/components/pwa/InstallAppButton";

const BANGLA_SUBHEADING =
  "মেডিকেল ভর্তির প্রস্তুতি থেকে MBBS-এর একাডেমিক শিক্ষা—প্রতিটি ধাপে আপনার শেখার বিশ্বস্ত সঙ্গী।";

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
          <div className="absolute inset-0 bg-dark-950/80" />
        </div>
      )}
      <div className="pointer-events-none absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-primary-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-48 -right-32 h-[30rem] w-[30rem] rounded-full bg-primary-900/40 blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-24 hidden h-full w-32 opacity-60 lg:block bg-dna" />

      <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 sm:pb-20 sm:pt-14">
        <div className="animate-fade-up text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary-500/30 bg-primary-600/10 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-300 sm:text-xs">
            <SparkIcon className="h-4 w-4" />
            MediSpark Academy
          </span>

          <h1 className="mx-auto mt-5 max-w-4xl text-balance text-4xl font-extrabold leading-tight tracking-tight text-heading sm:text-5xl lg:text-[3.4rem] xl:text-6xl">
            {headlineLines.map((line, index) => {
              const isAccentLine =
                headlineLines.length > 1 && index === headlineLines.length - 1;
              return (
                <span
                  key={index}
                  className={
                    isAccentLine
                      ? "block bg-gradient-to-r from-primary-400 via-primary-500 to-primary-600 bg-clip-text text-transparent"
                      : "block"
                  }
                >
                  {line}
                </span>
              );
            })}
          </h1>

          <p
            lang="bn"
            className="mx-auto mt-5 max-w-3xl text-base font-semibold leading-relaxed text-heading sm:text-lg"
          >
            {BANGLA_SUBHEADING}
          </p>

          {hero.description && (
            <p
              lang="bn"
              className="mx-auto mt-3 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-neutral-400 sm:text-base"
            >
              {hero.description}
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {primaryLabel && primaryHref && (
              <Link
                href={primaryHref}
                className="rounded-xl bg-primary-600 px-6 py-3.5 text-center font-semibold text-white shadow-lg shadow-primary-900/40 transition hover:bg-primary-700 active:scale-[0.98]"
              >
                {primaryLabel}
              </Link>
            )}
            <Link
              href="/register"
              className="rounded-xl border border-ink/20 bg-ink/5 px-6 py-3.5 text-center font-semibold text-heading transition hover:border-primary-500/60 hover:bg-ink/10 active:scale-[0.98]"
            >
              Get Started
            </Link>
            <InstallAppButton />
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:mt-12 sm:grid-cols-2">
          {SEGMENTS.map(({ key, title, items, Icon }) => (
            <article
              key={key}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-ink/10 bg-dark-950/60 p-5 text-left shadow-lg shadow-black/20 transition duration-300 hover:-translate-y-1 hover:border-primary-600/60 hover:shadow-primary-900/30 sm:p-6"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-primary-600/70 to-transparent opacity-0 transition duration-300 group-hover:opacity-100"
              />
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-600/15 text-primary-400 transition duration-300 group-hover:bg-primary-600 group-hover:text-white group-hover:shadow-md group-hover:shadow-primary-900/50">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="text-base font-bold leading-snug text-heading sm:text-lg">
                  {title}
                </h2>
              </div>
              <ul className="mt-4 grid gap-2">
                {items.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs leading-relaxed text-neutral-300 sm:text-sm"
                  >
                    <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

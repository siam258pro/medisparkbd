"use client";

import Link from "next/link";
import Image from "next/image";
import type { SVGProps } from "react";
import type { HeroSettings } from "@/lib/hero-constants";
import { DEFAULT_HERO_SETTINGS } from "@/lib/hero-constants";
import InstallAppButton from "@/components/pwa/InstallAppButton";
import { useLogo } from "@/components/LogoProvider";
import { useTheme } from "@/components/ThemeProvider";

const BANGLA_SUBHEADING =
  "MBBS Academic Learning-এর প্রতিটি ধাপে আপনার শেখার বিশ্বস্ত সঙ্গী।";

function SparkIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3zM19 14l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2zM5 14l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2z" />
    </svg>
  );
}

export default function Hero({
  hero = DEFAULT_HERO_SETTINGS,
}: {
  hero?: HeroSettings;
} = {}) {
  const { logo, light, dark } = useLogo();
  const { theme } = useTheme();
  const themedLogo = theme === "light" ? (light ?? logo) : (dark ?? logo);
  const logoSrc =
    themedLogo.updatedAt > 0 && !themedLogo.url.includes("v=")
      ? `${themedLogo.url}${themedLogo.url.includes("?") ? "&" : "?"}v=${themedLogo.updatedAt}`
      : themedLogo.url;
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
        <div className="animate-fade-up">
          {/* Logo zone: spans exactly from the top of the hero (bottom of the
              sliding banner) to the top of the headline. The invisible badge
              preserves the original line-box height so the headline never moves. */}
          <div className="relative">
            <span
              aria-hidden="true"
              className="invisible inline-flex items-center gap-2 rounded-full border border-primary-600/25 bg-primary-600/[0.07] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-400"
            >
              <SparkIcon className="h-3.5 w-3.5" />
              MediSpark Academy
            </span>
            {logoSrc && (
              <div className="pointer-events-none absolute inset-x-0 -top-14 bottom-[-1.5rem] flex items-center justify-center sm:-top-20 lg:-top-24">
                <div className="flex h-2/3 w-full items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={logoSrc}
                    alt="MediSpark Academy"
                    className="h-full w-full object-contain"
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="max-w-xl">
            <div className="text-center lg:text-left">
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
          </div>
        </div>
      </div>
    </section>
  );
}

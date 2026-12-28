"use client";

import SectionHeading, { ShirtIcon } from "@/components/home/SectionHeading";
import PremiumImageSlider, {
  type PremiumSliderSlide,
} from "@/components/home/PremiumImageSlider";
import type { JerseyItem } from "@/lib/content-admin";

export default function JerseyGallery({
  jerseys,
}: {
  jerseys: JerseyItem[];
}) {
  const slides: PremiumSliderSlide[] = (jerseys ?? [])
    .filter((jersey) => jersey.image)
    .map((jersey) => ({
      id: jersey.id,
      image: jersey.image,
      alt: jersey.name,
      badge:
        jersey.price > 0 ? (
          <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-primary-600/40 bg-dark-950/80 px-3 py-1 text-xs font-semibold text-primary-400 backdrop-blur">
            ৳ {jersey.price.toLocaleString("en-IN")}
          </span>
        ) : undefined,
      title: jersey.name,
      subtitle: jersey.note,
      footer: jersey.link ? (
        <a
          href={jersey.link}
          target={jersey.link.startsWith("/") ? undefined : "_blank"}
          rel="noopener noreferrer"
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 py-3 text-sm font-bold text-white transition duration-300 hover:bg-primary-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        >
          Order Now
          <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </a>
      ) : undefined,
    }));

  if (slides.length === 0) return null;

  return (
    <section
      id="jerseys"
      className="relative scroll-mt-24 overflow-hidden border-t border-ink/5 bg-dark-950"
    >
      <div className="pointer-events-none absolute left-1/2 top-24 h-80 w-80 -translate-x-1/2 rounded-full bg-primary-600/10 blur-3xl" />
      <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <SectionHeading icon={ShirtIcon}>Premium Jersey of MediSpark</SectionHeading>
        <PremiumImageSlider
          slides={slides}
          ariaLabel="Jersey of MediSpark gallery"
          aspectClass="aspect-[3/4]"
          closeLabel="Close jersey view"
        />
      </div>
    </section>
  );
}

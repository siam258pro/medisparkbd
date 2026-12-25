"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SuccessGalleryItem } from "@/lib/content-admin";

const AUTO_SLIDE_MS = 4000;
const SWIPE_THRESHOLD_PX = 40;
const RESUME_AFTER_INTERACTION_MS = 3500;

export default function SuccessGallery({
  images,
}: {
  images: SuccessGalleryItem[];
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchSwiped = useRef(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const slides = images ?? [];
  const slideCount = slides.length;

  const goTo = useCallback(
    (index: number) => {
      if (slideCount === 0) return;
      setActiveIndex(((index % slideCount) + slideCount) % slideCount);
    },
    [slideCount],
  );

  const pauseTemporarily = useCallback(() => {
    setPaused(true);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(
      () => setPaused(false),
      RESUME_AFTER_INTERACTION_MS,
    );
  }, []);

  useEffect(() => {
    return () => {
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    };
  }, []);

  useEffect(() => {
    if (paused || slideCount <= 1) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, AUTO_SLIDE_MS);
    return () => clearInterval(timer);
  }, [paused, slideCount]);

  useEffect(() => {
    if (!lightboxOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setLightboxOpen(false);
    }
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lightboxOpen]);

  if (slideCount === 0) return null;

  const activeSlide = slides[activeIndex] ?? slides[0];
  const hasMultiple = slideCount > 1;
  const labelOf = (item: SuccessGalleryItem) =>
    item.title || item.caption || "Success of MediSpark";

  return (
    <div className="mx-auto mt-10 w-full max-w-4xl">
      <div className="relative">
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="Success of MediSpark gallery"
          className="relative select-none overflow-hidden rounded-2xl border border-ink/10 bg-dark-950 shadow-lg shadow-black/20 sm:rounded-3xl"
          onMouseEnter={() => hasMultiple && setPaused(true)}
          onMouseLeave={() => hasMultiple && setPaused(false)}
          onFocus={() => hasMultiple && setPaused(true)}
          onBlur={() => hasMultiple && setPaused(false)}
          onTouchStart={(event) => {
            touchStartX.current = event.touches[0].clientX;
            if (hasMultiple) setPaused(true);
          }}
          onTouchEnd={(event) => {
            if (touchStartX.current === null) return;
            const deltaX = event.changedTouches[0].clientX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX) {
              if (hasMultiple) pauseTemporarily();
              return;
            }
            touchSwiped.current = true;
            goTo(activeIndex + (deltaX < 0 ? 1 : -1));
            pauseTemporarily();
          }}
          onClickCapture={(event) => {
            if (touchSwiped.current) {
              event.preventDefault();
              event.stopPropagation();
              touchSwiped.current = false;
            }
          }}
        >
          <div
            className="flex aspect-[4/3] touch-pan-y transition-transform duration-700 ease-out sm:aspect-[16/10]"
            style={{ transform: `translateX(-${activeIndex * 100}%)` }}
          >
            {slides.map((item, index) => (
              <div
                key={item.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${slideCount}: ${labelOf(item)}`}
                aria-hidden={index !== activeIndex}
                className="relative aspect-[4/3] w-full shrink-0 sm:aspect-[16/10]"
              >
                {item.image ? (
                  <button
                    type="button"
                    tabIndex={index === activeIndex ? 0 : -1}
                    onClick={() => {
                      if (index === activeIndex) setLightboxOpen(true);
                    }}
                    aria-label={`View ${labelOf(item)} in larger size`}
                    className="block h-full w-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.image}
                      alt={labelOf(item)}
                      draggable={false}
                      loading={index === 0 ? "eager" : "lazy"}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ) : null}
                {(item.title || item.caption) && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pb-4 pt-10">
                    {item.title && (
                      <p className="truncate text-center text-sm font-bold text-white drop-shadow">
                        {item.title}
                      </p>
                    )}
                    {item.caption && (
                      <p className="mt-0.5 truncate text-center text-xs text-neutral-300">
                        {item.caption}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={() => {
                goTo(activeIndex - 1);
                pauseTemporarily();
              }}
              aria-label="Previous image"
              className="absolute left-0 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-ink/10 bg-dark-950/90 text-heading shadow-md shadow-black/30 backdrop-blur transition hover:border-primary-600/60 hover:text-primary-400 sm:h-9 sm:w-9"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                viewBox="0 0 24 24"
              >
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => {
                goTo(activeIndex + 1);
                pauseTemporarily();
              }}
              aria-label="Next image"
              className="absolute right-0 top-1/2 flex h-8 w-8 -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full border border-ink/10 bg-dark-950/90 text-heading shadow-md shadow-black/30 backdrop-blur transition hover:border-primary-600/60 hover:text-primary-400 sm:h-9 sm:w-9"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                viewBox="0 0 24 24"
              >
                <path d="M9 6l6 6-6 6" />
              </svg>
            </button>
          </>
        )}
      </div>

      {hasMultiple && (
        <div className="mt-4 flex items-center justify-center gap-2">
          {slides.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                goTo(index);
                pauseTemporarily();
              }}
              aria-label={`Go to ${labelOf(item)}`}
              aria-current={index === activeIndex}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                index === activeIndex
                  ? "w-6 bg-primary-500 shadow-[0_0_8px_rgba(229,9,20,0.8)]"
                  : "w-1.5 bg-white/30 hover:bg-white/60"
              }`}
            />
          ))}
        </div>
      )}

      {lightboxOpen &&
        activeSlide.image &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${labelOf(activeSlide)} large view`}
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm sm:p-8"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close image view"
              className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full border border-ink/10 bg-dark-900/80 text-heading transition hover:border-primary-600/60 hover:text-primary-400"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                viewBox="0 0 24 24"
              >
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>

            <figure
              onClick={(event) => event.stopPropagation()}
              className="flex max-h-full max-w-4xl flex-col items-center"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeSlide.image}
                alt={labelOf(activeSlide)}
                className="max-h-[78vh] w-auto max-w-full rounded-2xl border border-ink/10 bg-dark-900 object-contain p-4 shadow-2xl shadow-primary-900/20 sm:p-8"
              />
              {(activeSlide.title || activeSlide.caption) && (
                <figcaption className="mt-4 text-center">
                  {activeSlide.title && (
                    <span className="font-bold text-heading">
                      {activeSlide.title}
                    </span>
                  )}
                  {activeSlide.caption && (
                    <span className="mt-1 block text-sm text-neutral-400">
                      {activeSlide.caption}
                    </span>
                  )}
                </figcaption>
              )}
            </figure>
          </div>,
          document.body,
        )}
    </div>
  );
}

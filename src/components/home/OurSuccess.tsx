import { fetchActiveSuccessGallery } from "@/lib/content-admin";
import SuccessGallery from "@/components/home/SuccessGallery";
import SectionHeading, { TrophyIcon } from "@/components/home/SectionHeading";

export default async function OurSuccess() {
  const galleryImages = await fetchActiveSuccessGallery();

  return (
    <section id="our-success" className="relative scroll-mt-24 overflow-hidden border-t border-ink/5 bg-dark-950">
      <div className="pointer-events-none absolute inset-0 bg-grid-lines opacity-60" />
      <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <SectionHeading icon={TrophyIcon}>Success of MediSpark</SectionHeading>

        {galleryImages.length > 0 ? (
          <SuccessGallery images={galleryImages} />
        ) : (
          <div className="mx-auto mt-12 flex max-w-4xl flex-col items-center justify-center rounded-3xl border border-dashed border-ink/15 bg-dark-900 px-6 py-20 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-600/10 text-primary-500">
              <TrophyIcon className="h-6 w-6" />
            </span>
            <p className="mt-4 font-display text-base font-bold text-heading">
              No success banners yet
            </p>
            <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-neutral-400">
              Banners uploaded from the admin panel will appear here in a premium
              slider.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

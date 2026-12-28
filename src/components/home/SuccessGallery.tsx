"use client";

import PremiumImageSlider, {
  type PremiumSliderSlide,
} from "@/components/home/PremiumImageSlider";
import type { SuccessGalleryItem } from "@/lib/content-admin";

export default function SuccessGallery({
  images,
}: {
  images: SuccessGalleryItem[];
}) {
  const slides: PremiumSliderSlide[] = (images ?? [])
    .filter((item) => item.image)
    .map((item, index) => ({
      id: item.id,
      image: item.image,
      alt: item.title || item.caption || `Success of MediSpark banner ${index + 1}`,
    }));

  if (slides.length === 0) return null;

  return (
    <PremiumImageSlider
      slides={slides}
      ariaLabel="Success of MediSpark gallery"
      aspectClass="aspect-[3/4]"
      closeLabel="Close banner view"
    />
  );
}

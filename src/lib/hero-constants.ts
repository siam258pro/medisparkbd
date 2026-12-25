// Client-safe hero constants & types (no server-only imports).

export const MAX_HERO_IMAGE_FILE_SIZE = 5 * 1024 * 1024;

export const ALLOWED_HERO_IMAGE_EXTENSIONS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".svg",
] as const;

export type HeroSettings = {
  headline: string;
  description: string;
  buttonText: string;
  buttonLink: string;
  isActive: boolean;
  backgroundImageUrl: string | null;
  backgroundFileName: string | null;
  updatedAt: number | null;
  updatedBy: string | null;
};

export const LEGACY_HERO_HEADLINES = [
  "Learn Smarter. Prepare Better.\nAchieve Your Dream.",
  "Where Your Dreams\nSpark Into Success",
] as const;
export const LEGACY_HERO_DESCRIPTION =
  "পড়াশোনা হোক আরও সহজ, প্রস্তুতি হোক আরও স্মার্ট। এইচএসসি একাডেমিক ও মেডিকেল অ্যাডমিশনের জন্য কোর্স, পরীক্ষা ও এক্সপার্ট সাপোর্ট—সবকিছু এখন এক জায়গায়।";
export const LEGACY_BRAND_NAME_PATTERN = /MediSpark Academic\s*(?:&|and)\s*Admission Care/i;

export const DEFAULT_HERO_SETTINGS: HeroSettings = {
  headline: "From Learning to Healing,\nWe Spark Excellence.",
  description:
    "Medical Admission Test Preparation এবং MBBS Academic Learning-এর জন্য প্রয়োজনীয় কোর্স, পরীক্ষা, স্টাডি রিসোর্স ও অভিজ্ঞ মেন্টরদের গাইডলাইন—সবকিছু এক প্ল্যাটফর্মে।",
  buttonText: "Explore Courses",
  buttonLink: "/courses",
  isActive: true,
  backgroundImageUrl: null,
  backgroundFileName: null,
  updatedAt: null,
  updatedBy: null,
};

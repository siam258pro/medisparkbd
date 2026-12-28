import { fetchWebsiteSettings } from "@/lib/website-settings";
import { DEFAULT_FAVICON_PATHS, faviconAssetUrl } from "@/lib/favicon-versions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BASE_MANIFEST = {
  name: "MediSpark BD — Academic & Admission Care",
  short_name: "MediSpark",
  description:
    "Courses, exams and guidelines for Academic & Admission — all in one platform.",
  id: "/",
  start_url: "/?source=pwa",
  scope: "/",
  display: "standalone",
  orientation: "portrait",
  dir: "ltr",
  lang: "en",
  background_color: "#0b1220",
  theme_color: "#0b1220",
  categories: ["education"],
  prefer_related_applications: false,
  related_applications: [
    {
      platform: "webapp",
      url: "https://medisparkbd.com/manifest.webmanifest",
    },
    {
      platform: "webapp",
      url: "https://medisparkbd.com/?source=pwa",
    },
  ],
  launch_handler: {
    route_to: "auto",
    navigate_existing_client: "always",
  },
};

function icon(src: string, sizes: string, purpose: "any" | "maskable") {
  return { src, sizes, type: "image/png", purpose };
}

export async function GET() {
  let settings: Awaited<ReturnType<typeof fetchWebsiteSettings>> = null;
  try {
    settings = await fetchWebsiteSettings();
  } catch {
    settings = null;
  }
  const custom = Boolean(settings?.faviconUrl);
  const src = (variant: keyof typeof DEFAULT_FAVICON_PATHS) =>
    custom && settings
      ? faviconAssetUrl(settings, variant)
      : DEFAULT_FAVICON_PATHS[variant];

  const manifest = {
    ...BASE_MANIFEST,
    icons: [
      icon(src("icon-192"), "192x192", "any"),
      icon(src("icon-512"), "512x512", "any"),
      icon(src("maskable-192"), "192x192", "maskable"),
      icon(src("maskable-512"), "512x512", "maskable"),
    ],
  };
  return new Response(JSON.stringify(manifest), {
    status: 200,
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

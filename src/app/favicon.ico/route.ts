import { fetchWebsiteSettings } from "@/lib/website-settings";
import { DEFAULT_FAVICON_PATHS, faviconAssetUrl } from "@/lib/favicon-versions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let target: string = DEFAULT_FAVICON_PATHS["favicon-ico"];
  try {
    const settings = await fetchWebsiteSettings();
    if (settings?.faviconUrl) {
      target = faviconAssetUrl(settings, "favicon-ico");
    }
  } catch {
    // keep default
  }
  return new Response(null, {
    status: 307,
    headers: {
      Location: target,
      "Cache-Control": "no-store, max-age=0, must-revalidate",
    },
  });
}

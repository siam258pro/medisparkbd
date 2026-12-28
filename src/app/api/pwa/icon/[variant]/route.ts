import type { NextRequest } from "next/server";
import { fetchWebsiteSettings } from "@/lib/website-settings";
import {
  DEFAULT_FAVICON_PATHS,
  isFaviconVariant,
} from "@/lib/favicon-versions";
import { getFaviconVariant } from "@/lib/favicon-assets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fallback(variant: keyof typeof DEFAULT_FAVICON_PATHS, noStore: boolean) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: DEFAULT_FAVICON_PATHS[variant],
      "Cache-Control": noStore ? "no-store" : "public, max-age=60",
    },
  });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ variant: string }> },
) {
  const { variant } = await params;
  if (!isFaviconVariant(variant)) {
    return new Response("Not found", { status: 404 });
  }

  let settings = null;
  try {
    settings = await fetchWebsiteSettings();
  } catch {
    settings = null;
  }

  if (!settings?.faviconUrl) {
    return fallback(variant, true);
  }

  const versioned = Boolean(request.nextUrl.searchParams.get("v"));
  try {
    const icon = await getFaviconVariant(
      settings.faviconUrl,
      settings.faviconUpdatedAt,
      variant,
    );
    return new Response(new Uint8Array(icon.body), {
      status: 200,
      headers: {
        "Content-Type": icon.contentType,
        "Content-Length": String(icon.body.length),
        "Cache-Control": versioned
          ? "public, max-age=31536000, immutable"
          : "public, max-age=300, stale-while-revalidate=600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    console.error(`Favicon variant "${variant}" render failed:`, error);
    return fallback(variant, true);
  }
}

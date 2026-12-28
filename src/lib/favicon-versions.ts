// Pure helpers (no native deps) shared by the server icon renderer,
// the manifest route, the layout metadata and the admin favicon UI.

export const FAVICON_VARIANTS = [
  "icon-192",
  "icon-512",
  "maskable-192",
  "maskable-512",
  "apple-touch",
  "favicon-48",
  "favicon-32",
  "favicon-16",
  "favicon-ico",
] as const;

export type FaviconVariant = (typeof FAVICON_VARIANTS)[number];

export const DEFAULT_FAVICON_PATHS: Record<FaviconVariant, string> = {
  "icon-192": "/icons/icon-192-v2.png",
  "icon-512": "/icons/icon-512-v2.png",
  "maskable-192": "/icons/maskable-192-v2.png",
  "maskable-512": "/icons/maskable-512-v2.png",
  "apple-touch": "/icons/apple-touch-icon-v2.png",
  "favicon-48": "/icons/icon-192-v2.png",
  "favicon-32": "/icons/icon-192-v2.png",
  "favicon-16": "/icons/icon-192-v2.png",
  "favicon-ico": "/favicon-default.ico",
};

export function isFaviconVariant(value: string): value is FaviconVariant {
  return (FAVICON_VARIANTS as readonly string[]).includes(value);
}

export function faviconVariantPath(variant: FaviconVariant): string {
  return `/api/pwa/icon/${variant}`;
}

export function faviconVariantUrl(
  variant: FaviconVariant,
  version?: number | null,
): string {
  const base = faviconVariantPath(variant);
  return version && version > 0 ? `${base}?v=${version}` : base;
}

export type FaviconSettingsShape = {
  faviconUrl: string | null;
  faviconUpdatedAt: number | null;
};

/** Versioned URL for the admin-uploaded icon, or the bundled default. */
export function faviconAssetUrl(
  settings: FaviconSettingsShape,
  variant: FaviconVariant,
): string {
  if (!settings.faviconUrl) return DEFAULT_FAVICON_PATHS[variant];
  return faviconVariantUrl(variant, settings.faviconUpdatedAt ?? 1);
}

/** Next.js Metadata `icons` object derived from the current settings. */
export function faviconMetadataIcons(settings: FaviconSettingsShape) {
  return {
    icon: [
      {
        url: faviconAssetUrl(settings, "favicon-ico"),
        type: "image/x-icon",
        sizes: "any",
      },
      {
        url: faviconAssetUrl(settings, "favicon-32"),
        type: "image/png",
        sizes: "32x32",
      },
      {
        url: faviconAssetUrl(settings, "icon-192"),
        type: "image/png",
        sizes: "192x192",
      },
      {
        url: faviconAssetUrl(settings, "icon-512"),
        type: "image/png",
        sizes: "512x512",
      },
    ],
    apple: [
      {
        url: faviconAssetUrl(settings, "apple-touch"),
        type: "image/png",
        sizes: "180x180",
      },
    ],
  };
}

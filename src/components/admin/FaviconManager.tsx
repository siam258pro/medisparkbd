"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useWebsiteSettings } from "@/components/WebsiteSettingsProvider";
import {
  ALLOWED_FAVICON_EXTENSIONS,
  MAX_FAVICON_FILE_SIZE,
} from "@/lib/website-settings-constants";
import { AccessLoading, AccessMessage } from "@/components/auth/AccessGuard";
import {
  DEFAULT_FAVICON_PATHS,
  faviconAssetUrl,
  faviconVariantUrl,
  type FaviconVariant,
} from "@/lib/favicon-versions";

type Notice = { kind: "success" | "error"; text: string };

const FAVICON_ACCEPT =
  ".ico,.png,.jpg,.jpeg,.webp,.gif,.svg,image/x-icon,image/png,image/jpeg,image/webp,image/gif,image/svg+xml";

function cacheBustedFavicon(url: string, version: number | null): string {
  if (!url) return url;
  const v = version ?? Date.now();
  return url.includes("?") ? `${url}&v=${v}` : `${url}?v=${v}`;
}

/** Keeps the browser tab icon + apple touch icon in sync with the latest favicon. */
export function applyFaviconToHead(
  url: string | null,
  version?: number | null,
) {
  if (typeof document === "undefined") return;
  const head = document.head;
  head
    .querySelectorAll(
      'link[rel="icon"], link[rel="apple-touch-icon"], link[rel="shortcut icon"]',
    )
    .forEach((node) => node.remove());

  const add = (
    rel: string,
    href: string,
    attrs: Record<string, string> = {},
  ) => {
    const link = document.createElement("link");
    link.rel = rel;
    link.href = href;
    for (const [key, value] of Object.entries(attrs)) {
      link.setAttribute(key, value);
    }
    head.appendChild(link);
  };

  if (!url) {
    add("icon", DEFAULT_FAVICON_PATHS["favicon-ico"], { type: "image/x-icon" });
    add("icon", "/icons/icon-192-v2.png", { type: "image/png", sizes: "192x192" });
    add("icon", "/icons/icon-512-v2.png", { type: "image/png", sizes: "512x512" });
    add("apple-touch-icon", "/icons/apple-touch-icon-v2.png", {
      type: "image/png",
      sizes: "180x180",
    });
    return;
  }

  const v = version ?? Date.now();
  const src = (variant: FaviconVariant) => faviconVariantUrl(variant, v);
  add("icon", src("favicon-ico"), { type: "image/x-icon", sizes: "any" });
  add("icon", src("favicon-32"), { type: "image/png", sizes: "32x32" });
  add("icon", src("icon-192"), { type: "image/png", sizes: "192x192" });
  add("icon", src("icon-512"), { type: "image/png", sizes: "512x512" });
  add("apple-touch-icon", src("apple-touch"), {
    type: "image/png",
    sizes: "180x180",
  });
}

export default function FaviconManager() {
  const { user, authLoading } = useAuth();
  const { settings, refresh } = useWebsiteSettings();

  const [selected, setSelected] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [adminStatus, setAdminStatus] = useState<
    "checking" | "admin" | "denied"
  >("checking");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    let cancelled = false;
    user
      .getIdToken()
      .then((token) =>
        fetch("/api/admin", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }),
      )
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { isAdmin?: boolean } | null) => {
        if (cancelled) return;
        setAdminStatus(data?.isAdmin ? "admin" : "denied");
      })
      .catch(() => {
        if (!cancelled) setAdminStatus("denied");
      });
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const adminCheck = !authLoading && !user ? "denied" : adminStatus;

  if (authLoading || adminCheck === "checking") {
    return <AccessLoading label="Checking administrator access…" />;
  }

  if (adminCheck === "denied") {
    return (
      <AccessMessage
        title="Administrators only"
        message="The favicon settings are restricted to authorized administrators. Your account does not have permission to change them."
        actionLabel="Back to Home"
        actionHref="/admin"
      />
    );
  }

  const activeFaviconUrl = settings.faviconUrl;

  function handleFileChange(file: File | undefined) {
    setNotice(null);
    if (!file) {
      setSelected(null);
      setPreviewUrl(null);
      return;
    }
    const extension = file.name.includes(".")
      ? `.${file.name.split(".").pop()?.toLowerCase()}`
      : "";
    if (
      !ALLOWED_FAVICON_EXTENSIONS.includes(
        extension as (typeof ALLOWED_FAVICON_EXTENSIONS)[number],
      )
    ) {
      setNotice({
        kind: "error",
        text: "Unsupported file type. Use ICO, PNG, JPG, WebP, GIF or SVG.",
      });
      return;
    }
    if (file.size > MAX_FAVICON_FILE_SIZE) {
      setNotice({
        kind: "error",
        text: "File is too large. The favicon must be 5 MB or smaller.",
      });
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelected(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleSave() {
    if (!selected || !user) return;
    setBusy("save");
    setNotice(null);
    try {
      const token = await user.getIdToken();
      const formData = new FormData();
      formData.append("favicon", selected);
      const response = await fetch("/api/website-settings", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = (await response.json()) as {
        error?: string;
        settings?: {
          faviconUrl?: string | null;
          faviconUpdatedAt?: number | null;
        };
      };
      if (!response.ok) {
        setNotice({
          kind: "error",
          text: data.error ?? "Failed to save the favicon.",
        });
        return;
      }
      await refresh();
      // Live update: swap the tab icon + generated PWA icon URLs immediately.
      const savedUrl = data.settings?.faviconUrl ?? null;
      const savedVersion = data.settings?.faviconUpdatedAt ?? Date.now();
      applyFaviconToHead(savedUrl, savedVersion);
      // Ask the service worker to re-check so the manifest/icon update reaches
      // the registration without waiting for the next scheduled poll.
      void navigator.serviceWorker
        ?.getRegistration?.()
        .then((reg) => reg?.update?.())
        .catch(() => undefined);
      setSelected(null);
      setPreviewUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setNotice({
        kind: "success",
        text: "Favicon and PWA app icons saved. Reopen the installed app to refresh its Home Screen icon; if Chrome keeps the old icon cached, uninstall and install the app again.",
      });
    } catch {
      setNotice({ kind: "error", text: "Failed to save the favicon." });
    } finally {
      setBusy(null);
    }
  }

  async function handleRemove() {
    if (!user) return;
    setBusy("remove");
    setNotice(null);
    try {
      const token = await user.getIdToken();
      const response = await fetch(
        "/api/website-settings?target=favicon",
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setNotice({
          kind: "error",
          text: data?.error ?? "Failed to restore the default favicon.",
        });
        return;
      }
      await refresh();
      applyFaviconToHead(null);
      setNotice({
        kind: "success",
        text: "Custom favicon and PWA app icons removed. The default MediSpark icons are active again.",
      });
    } catch {
      setNotice({ kind: "error", text: "Failed to restore the default favicon." });
    } finally {
      setBusy(null);
    }
  }

  const displayUrl =
    previewUrl ??
    (activeFaviconUrl
      ? cacheBustedFavicon(activeFaviconUrl, settings.faviconUpdatedAt)
      : null);
  const pwaPreviewVariants: Array<{ variant: FaviconVariant; label: string }> = [
    { variant: "icon-192", label: "App Icon 192×192" },
    { variant: "icon-512", label: "App Icon 512×512" },
    { variant: "maskable-192", label: "Maskable 192×192" },
    { variant: "apple-touch", label: "Apple Touch 180×180" },
  ];
  const pwaIconSrc = (variant: FaviconVariant) =>
    faviconAssetUrl(
      {
        faviconUrl: activeFaviconUrl,
        faviconUpdatedAt: settings.faviconUpdatedAt,
      },
      variant,
    );

  return (
    <section className="rounded-2xl border border-[#eaeaea] bg-white shadow-sm shadow-[#111113]/5 admin-dark:border-[#2a2a2f] admin-dark:bg-[#141416] p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold text-[#111113] admin-dark:text-white">
          Favicon &amp; PWA App Icon
        </h2>
        <span className="rounded-full bg-dark-800 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-neutral-400">
          {activeFaviconUrl ? "Custom" : "Not set"}
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-500 admin-dark:text-slate-400">
        Shown in the browser tab, bookmarks, web manifest and Chrome&apos;s
        installed / Add-to-Home-Screen app icon. Uploading one image generates
        the 192×192, 512×512, maskable, Apple Touch and favicon.ico assets
        automatically.
      </p>

      <div className="mt-5 flex min-h-44 items-center justify-center rounded-xl bg-[#fafafa] admin-dark:bg-[#17171a] p-6">
        {displayUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={displayUrl}
            alt="Active website favicon"
            className="max-h-24 max-w-full object-contain"
          />
        ) : (
          <div className="text-center">
            <p className="text-sm font-semibold text-[#111113] admin-dark:text-white">
              Default MediSpark favicon
            </p>
            <p className="mt-1 text-xs text-slate-500 admin-dark:text-slate-400">
              Upload a custom favicon to replace it.
            </p>
          </div>
        )}
      </div>

      {activeFaviconUrl && (
        <div className="mt-5 rounded-xl border border-[#eaeaea] bg-[#fafafa] p-4 admin-dark:border-[#2a2a2f] admin-dark:bg-[#17171a]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 admin-dark:text-slate-400">
            Generated PWA &amp; App Icon assets
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {pwaPreviewVariants.map(({ variant, label }) => (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                key={variant}
                src={pwaIconSrc(variant)}
                alt={label}
                title={label}
                className="mx-auto h-20 w-20 rounded-xl border border-ink/10 bg-white object-contain p-1.5"
              />
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500 admin-dark:text-slate-400">
            These URLs are versioned, so refreshing the page (or reopening the
            installed PWA) loads the new icon instead of a cached old one.
          </p>
        </div>
      )}

      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-slate-500 admin-dark:text-slate-400">Status</dt>
          <dd
            className={
              activeFaviconUrl
                ? "mt-0.5 font-semibold text-[#c8102e] admin-dark:text-primary-400"
                : "mt-0.5 font-semibold text-[#111113] admin-dark:text-white"
            }
          >
            {activeFaviconUrl ? "Custom favicon" : "Default favicon"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500 admin-dark:text-slate-400">File</dt>
          <dd className="mt-0.5 font-mono text-xs text-slate-600 admin-dark:text-slate-400">
            {activeFaviconUrl ? settings.faviconFileName : "favicon.ico"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500 admin-dark:text-slate-400">Last updated</dt>
          <dd className="mt-0.5 text-slate-600 admin-dark:text-slate-400">
            {activeFaviconUrl && settings.faviconUpdatedAt
              ? new Date(settings.faviconUpdatedAt).toLocaleString()
              : "Never (using default)"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500 admin-dark:text-slate-400">Updated by</dt>
          <dd className="mt-0.5 text-slate-600 admin-dark:text-slate-400">
            {activeFaviconUrl && settings.updatedBy ? settings.updatedBy : "—"}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-slate-500 admin-dark:text-slate-400">PWA assets</dt>
          <dd className="mt-0.5 text-slate-600 admin-dark:text-slate-400">
            {activeFaviconUrl
              ? "192×192, 512×512, maskable 192/512, Apple Touch 180 and favicon.ico are generated from this image and linked in /manifest.webmanifest."
              : "Bundled default icons are used until a custom favicon is uploaded."}
          </dd>
        </div>
      </dl>

      <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-ink/20 bg-[#fafafa] admin-dark:bg-[#17171a] px-6 py-10 text-center transition hover:border-primary-500/50 hover:bg-primary-500/5">
        <svg
          className="h-8 w-8 text-slate-500 admin-dark:text-slate-400"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          viewBox="0 0 24 24"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <path d="M17 8l-5-5-5 5" />
          <path d="M12 3v12" />
        </svg>
        <span className="mt-3 text-sm font-semibold text-[#111113] admin-dark:text-white">
          {busy === "save"
            ? "Uploading & saving…"
            : selected
              ? selected.name
              : activeFaviconUrl
                ? "Click to replace the favicon / app icon"
                : "Click to choose a favicon / app icon"}
        </span>
        <span className="mt-1 text-xs text-slate-500 admin-dark:text-slate-400">
          {selected
            ? `${(selected.size / 1024).toFixed(1)} KB`
            : "ICO, PNG, JPG, WebP, GIF or SVG — max 5 MB"}
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept={FAVICON_ACCEPT}
          className="sr-only"
          onChange={(event) => {
            handleFileChange(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>

      {notice && (
        <p
          className={
            notice.kind === "success"
              ? "mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 admin-dark:text-emerald-400"
              : "mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-600 admin-dark:text-red-400"
          }
          role="status"
        >
          {notice.text}
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={!selected || busy !== null}
          className="rounded-xl bg-primary-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-900/40 transition hover:bg-primary-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy === "save"
            ? "Saving…"
            : activeFaviconUrl
              ? "Replace Favicon & App Icon"
              : "Save Favicon & App Icon"}
        </button>
        {activeFaviconUrl && (
          <button
            type="button"
            onClick={handleRemove}
            disabled={busy !== null}
            className="rounded-xl border border-red-500/40 bg-red-500/10 px-6 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50 admin-dark:text-red-400"
          >
            {busy === "remove" ? "Removing…" : "Remove Icon & Restore Default"}
          </button>
        )}
      </div>
    </section>
  );
}

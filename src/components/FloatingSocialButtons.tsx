"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useExamLock } from "@/components/exam/ExamLockContext";
import { useWebsiteSettings } from "@/components/WebsiteSettingsProvider";
import { whatsappUrl } from "@/lib/student-contact";
import { FLOATING_SOCIAL_CONFIG } from "@/lib/floating-social-config";
import { normalizeHttpUrl } from "@/lib/form-validation";
import type { SocialLink } from "@/lib/social-links-constants";

const FACEBOOK_ICON =
  "M13.5 21v-7h2.4l.36-2.8H13.5V9.4c0-.81.22-1.36 1.39-1.36h1.48V5.55c-.26-.03-1.14-.11-2.16-.11-2.14 0-3.61 1.3-3.61 3.7v2.06H8.2V14h2.4v7h2.9z";

const WHATSAPP_ICON =
  "M17.47 14.38c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.5 0 1.47 1.07 2.89 1.22 3.09.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35zM12.05 21.79h-.01a9.87 9.87 0 01-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.83 9.83 0 01-1.51-5.26c0-5.45 4.44-9.88 9.9-9.88a9.82 9.82 0 016.99 2.9 9.82 9.82 0 012.9 6.99c0 5.44-4.44 9.87-9.9 9.87zm8.42-18.3A11.8 11.8 0 0012.05 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.59 5.96L.06 24l6.3-1.65a11.9 11.9 0 005.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.9 0-3.18-1.24-6.16-3.49-8.4z";

function toHttpUrl(value: string | null | undefined): string | null {
  const normalized = normalizeHttpUrl(value);
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

const BUTTON_CLASS =
  "group flex h-12 w-12 items-center justify-center rounded-full text-white ring-1 ring-white/15 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-dark-950 active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100 sm:h-[52px] sm:w-[52px]";

export default function FloatingSocialButtons() {
  const pathname = usePathname();
  const { isLocked } = useExamLock();
  const { settings } = useWebsiteSettings();
  const [socialFacebookUrl, setSocialFacebookUrl] = useState<string | null>(null);

  const settingsFacebookHref =
    toHttpUrl(settings.facebookUrl) ?? toHttpUrl(FLOATING_SOCIAL_CONFIG.facebookUrl);

  useEffect(() => {
    if (settingsFacebookHref) return;
    let cancelled = false;
    fetch("/api/social-links", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { links?: SocialLink[] } | null) => {
        if (cancelled) return;
        const facebook = data?.links?.find(
          (link) => link.key === "facebook" && link.isActive,
        );
        const href = toHttpUrl(facebook?.url);
        if (href) setSocialFacebookUrl(href);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [settingsFacebookHref]);

  if (pathname.startsWith("/admin") || isLocked) return null;

  const facebookHref = settingsFacebookHref ?? socialFacebookUrl;
  const whatsappHref =
    whatsappUrl(settings.contactPhone) ?? whatsappUrl(FLOATING_SOCIAL_CONFIG.whatsappNumber);

  if (!facebookHref && !whatsappHref) return null;

  return (
    <div
      className="fixed right-4 z-[55] flex flex-col items-end gap-3 sm:right-6"
      style={{ bottom: "calc(5.25rem + env(safe-area-inset-bottom))" }}
    >
      {facebookHref && (
        <a
          href={facebookHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="MediSpark on Facebook"
          title="MediSpark on Facebook"
          className={`${BUTTON_CLASS} bg-[#1877F2] shadow-[0_8px_22px_-4px_rgba(24,119,242,0.55)] hover:shadow-[0_12px_28px_-4px_rgba(24,119,242,0.7)]`}
        >
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-6 w-6 sm:h-[26px] sm:w-[26px]">
            <path d={FACEBOOK_ICON} />
          </svg>
        </a>
      )}
      {whatsappHref && (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with MediSpark on WhatsApp"
          title="Chat with MediSpark on WhatsApp"
          className={`${BUTTON_CLASS} bg-[#25D366] shadow-[0_8px_22px_-4px_rgba(37,211,102,0.5)] hover:shadow-[0_12px_28px_-4px_rgba(37,211,102,0.65)]`}
        >
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-6 w-6 sm:h-[26px] sm:w-[26px]">
            <path d={WHATSAPP_ICON} />
          </svg>
        </a>
      )}
    </div>
  );
}

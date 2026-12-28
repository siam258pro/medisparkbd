import Link from "next/link";
import Logo from "@/components/Logo";
import { mainNavLinks } from "@/lib/nav-links";
import { getWebsiteSettingsWithFallback } from "@/lib/website-settings";
import { fetchActiveSocialLinks } from "@/lib/social-links";
import { getSocialPlatformIcon } from "@/components/social-icons";
import {
  fetchActiveCourseCategories,
  getCourseCategoryDisplayName,
} from "@/lib/course-categories-store";

export default async function Footer() {
  const [settings, socialLinks, programCategories] = await Promise.all([
    getWebsiteSettingsWithFallback(),
    fetchActiveSocialLinks(),
    fetchActiveCourseCategories(),
  ]);
  const footerLinks =
    settings.footerLinks && settings.footerLinks.length > 0
      ? settings.footerLinks
      : mainNavLinks.map((link) => ({ label: link.label, href: link.href }));

  // Programs column follows Admin-managed course categories; falls back to a
  // static list only when no categories exist.
  const programLinks =
    settings.showPrograms &&
    (programCategories.length > 0
      ? programCategories.map((category) => ({
          label: getCourseCategoryDisplayName(category),
          href: category.href,
        }))
      : [
          { label: "MBBS Academic", href: "/courses/mbbs-academic" },
          { label: "Medical Admission", href: "/courses/admission" },
          { label: "HSC", href: "/courses/academic" },
          { label: "SSC", href: "/courses/ssc" },
          { label: "University Admission", href: "/courses/varsity" },
        ]);

  return (
    <footer className="relative overflow-hidden border-t border-ink/10 bg-dark-950 text-neutral-400">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary-600/50 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-medical-cross opacity-50" />

      <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr] lg:gap-12">
        <div className="sm:col-span-2 lg:col-span-1">
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-neutral-400">
            {settings.tagline}
          </p>
        </div>

        {settings.showExplore && (
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-heading">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {footerLinks.map((link) => (
                <li key={link.href + link.label}>
                  {link.href.startsWith("/") ? (
                    <Link
                      href={link.href}
                      className="text-neutral-400 transition hover:text-primary-400"
                    >
                      {link.label}
                    </Link>
                  ) : (
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      className="text-neutral-400 transition hover:text-primary-400"
                    >
                      {link.label}
                    </a>
                  )}
                </li>
              ))}
              <li>
                <Link
                  href="/login"
                  className="text-neutral-400 transition hover:text-primary-400"
                >
                  Login
                </Link>
              </li>
            </ul>
          </div>
        )}

        {settings.showPrograms && programLinks && (
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-heading">
              Programs
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {programLinks.map((link) => (
                <li key={link.href + link.label}>
                  <Link
                    href={link.href}
                    className="text-neutral-400 transition hover:text-primary-400"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li className="text-neutral-400">Model Tests</li>
              <li className="text-neutral-400">Expert Q&amp;A</li>
            </ul>
          </div>
        )}

        {settings.showContact && (
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-heading">
              Contact
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-neutral-400">
              {settings.contactEmail && (
                <li>
                  <a
                    href={`mailto:${settings.contactEmail}`}
                    className="transition hover:text-primary-400"
                  >
                    {settings.contactEmail}
                  </a>
                </li>
              )}
              {settings.contactPhone && (
                <li>
                  <a
                    href={`tel:${settings.contactPhone}`}
                    className="transition hover:text-primary-400"
                  >
                    {settings.contactPhone}
                  </a>
                </li>
              )}
              {settings.address && <li>{settings.address}</li>}
              {socialLinks.length > 0 && (
                <li className="flex flex-wrap items-center gap-2 pt-1">
                  {socialLinks.map((link) => {
                    const icon = getSocialPlatformIcon(link.key);
                    return (
                      <a
                        key={link.key}
                        href={link.url ?? "#"}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={link.label}
                        title={link.label}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-ink/10 bg-ink/[0.03] text-neutral-400 transition hover:border-primary-500/35 hover:bg-primary-600/10 hover:text-primary-400"
                      >
                        {icon ? (
                          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="h-[18px] w-[18px]">
                            <path d={icon} />
                          </svg>
                        ) : null}
                        <span className="sr-only">{link.label}</span>
                      </a>
                    );
                  })}
                </li>
              )}
              {(settings.otherContactLinks ?? []).map((link) => (
                <li key={link.href + link.label}>
                  {link.href.startsWith("/") ? (
                    <Link
                      href={link.href}
                      className="transition hover:text-primary-400"
                    >
                      {link.label}
                    </Link>
                  ) : (
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      className="transition hover:text-primary-400"
                    >
                      {link.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="relative border-t border-ink/10 py-6 pb-24 text-center text-xs text-neutral-500 sm:pb-6">
        {settings.copyrightText ??
          `© ${new Date().getFullYear()} ${settings.siteName}. All rights reserved.`}
      </div>
    </footer>
  );
}

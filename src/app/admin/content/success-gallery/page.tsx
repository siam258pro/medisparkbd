"use client";

import { useCallback, useEffect, useState } from "react";
import { AccessLoading, AccessMessage } from "@/components/auth/AccessGuard";
import {
  useAdminGate,
  noticeClass,
  cardClass,
  buttonPrimaryClass,
  buttonDangerClass,
  type Notice,
} from "@/components/admin/admin-ui";
import { MediaUploadField } from "@/components/admin/MediaUploadField";

type SuccessBanner = {
  id: string;
  title: string;
  caption: string | null;
  image: string | null;
  isActive: boolean;
  order: number;
};

type HomepageSection = {
  key: string;
  title?: string | null;
  description?: string | null;
  isActive: boolean;
};

const EMPTY = { id: "", title: "", caption: "", image: "" };

export default function SuccessGalleryPage() {
  const gate = useAdminGate();
  const [images, setImages] = useState<SuccessBanner[] | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [sectionActive, setSectionActive] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/success-gallery", {
        cache: "no-store",
        headers: gate.headers,
      });
      const data = (await response.json()) as { images?: SuccessBanner[] };
      setImages(data.images ?? []);
    } catch {
      setImages([]);
    }
    try {
      const response = await fetch("/api/homepage-sections", { cache: "no-store" });
      const data = (await response.json()) as { sections?: HomepageSection[] };
      const section = data.sections?.find((item) => item.key === "our-success");
      setSectionActive(section ? section.isActive : true);
    } catch {
      // Leave section visibility unknown.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- gate.headers is stable once the gate is ready
  }, [gate.ready]);

  useEffect(() => {
    if (gate.ready) void Promise.resolve().then(load);
  }, [gate.ready, load]);

  if (!gate.ready) {
    return gate.denied ? (
      <AccessMessage
        title="Administrators only"
        message="Restricted to authorized administrators."
        actionLabel="Back to Admin Home"
        actionHref="/admin"
      />
    ) : (
      <AccessLoading label="Loading success banners…" />
    );
  }

  async function save() {
    if (!form.image.trim()) {
      setNotice({ kind: "error", text: "Upload a banner image first." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/success-gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify({
          ...(form.id ? { id: form.id } : {}),
          title: form.title,
          caption: form.caption,
          image: form.image,
          isActive: true,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        images?: SuccessBanner[];
      } | null;
      if (!response.ok) {
        setNotice({ kind: "error", text: data?.error ?? "Failed to save the banner." });
        return;
      }
      setImages(data?.images ?? []);
      const wasEdit = Boolean(form.id);
      setForm(EMPTY);
      setNotice({
        kind: "success",
        text: wasEdit
          ? "Banner updated. The home page now shows the latest version."
          : "Banner added to the Success of MediSpark slider.",
      });
    } catch {
      setNotice({ kind: "error", text: "Network error — could not save the banner." });
    } finally {
      setBusy(false);
    }
  }

  function startEdit(item: SuccessBanner) {
    setForm({
      id: item.id,
      title: item.title ?? "",
      caption: item.caption ?? "",
      image: item.image ?? "",
    });
    setNotice(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggleActive(item: SuccessBanner) {
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/success-gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify({
          id: item.id,
          title: item.title,
          caption: item.caption ?? "",
          image: item.image ?? "",
          isActive: !item.isActive,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        images?: SuccessBanner[];
      } | null;
      if (!response.ok) {
        setNotice({ kind: "error", text: data?.error ?? "Failed to update the banner." });
        return;
      }
      setImages(data?.images ?? []);
      setNotice({
        kind: "success",
        text: `Banner ${item.isActive ? "hidden from" : "visible on"} the home page.`,
      });
    } catch {
      setNotice({ kind: "error", text: "Network error — could not update the banner." });
    } finally {
      setBusy(false);
    }
  }

  async function move(id: string, direction: -1 | 1) {
    const list = images ?? [];
    const index = list.findIndex((item) => item.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= list.length) return;
    const order = list.map((item) => item.id);
    [order[index], order[target]] = [order[target], order[index]];
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/success-gallery", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify({ order }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        images?: SuccessBanner[];
      } | null;
      if (!response.ok) {
        setNotice({ kind: "error", text: data?.error ?? "Failed to reorder banners." });
        return;
      }
      setImages(data?.images ?? []);
      setNotice({ kind: "success", text: "Slider order updated on the home page." });
    } catch {
      setNotice({ kind: "error", text: "Network error — could not reorder banners." });
    } finally {
      setBusy(false);
    }
  }

  async function toggleSection() {
    setBusy(true);
    setNotice(null);
    try {
      const current = await fetch("/api/homepage-sections", { cache: "no-store" });
      const data = (await current.json()) as { sections?: HomepageSection[] };
      const sections = data.sections ?? [];
      const nextActive = !(sectionActive ?? true);
      const updated = sections.map((section) =>
        section.key === "our-success" ? { ...section, isActive: nextActive } : section,
      );
      if (!updated.some((section) => section.key === "our-success")) {
        updated.push({ key: "our-success", isActive: nextActive });
      }
      const response = await fetch("/api/homepage-sections", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify({ sections: updated }),
      });
      if (!response.ok) {
        const errData = (await response.json().catch(() => null)) as { error?: string } | null;
        setNotice({ kind: "error", text: errData?.error ?? "Failed to update the section." });
        return;
      }
      setSectionActive(nextActive);
      setNotice({
        kind: "success",
        text: `Success of MediSpark section ${nextActive ? "visible on" : "hidden from"} the home page.`,
      });
    } catch {
      setNotice({ kind: "error", text: "Network error — could not update the section." });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this banner?")) return;
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/success-gallery", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify({ id }),
      });
      const data = (await response.json().catch(() => null)) as {
        images?: SuccessBanner[];
        error?: string;
      } | null;
      if (!response.ok) {
        setNotice({ kind: "error", text: data?.error ?? "Failed to delete the banner." });
        return;
      }
      setImages(data?.images ?? []);
      setNotice({ kind: "success", text: "Banner deleted." });
    } catch {
      setNotice({ kind: "error", text: "Network error — could not delete the banner." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#111113] admin-dark:text-white">
            Success of MediSpark
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 admin-dark:text-slate-400">
            Banner images for the &ldquo;Success of MediSpark&rdquo; slider on the home page — list order is the slide order. Active banners appear automatically.
          </p>
        </div>
        {sectionActive !== null && (
          <button
            type="button"
            onClick={() => void toggleSection()}
            disabled={busy}
            aria-pressed={sectionActive}
            className={`rounded-xl border px-4 py-2.5 text-xs font-extrabold uppercase tracking-wide transition ${
              sectionActive
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20"
                : "border-zinc-400/40 bg-zinc-500/10 text-slate-500 hover:bg-zinc-500/20"
            }`}
          >
            {sectionActive ? "Section: Visible" : "Section: Hidden"}
          </button>
        )}
      </header>

      <div className={`${cardClass} mt-5 p-4 sm:p-5`}>
        <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400">
          {form.id ? "Update banner" : "Add banner"}
        </h3>
        <form
          className="mt-3 grid grid-cols-1 gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div>
            <MediaUploadField
              id="sg-image"
              label="Banner image"
              value={form.image}
              onChange={(url) => setForm({ ...form, image: url })}
              directory="success-gallery"
              preview
              placeholder="Upload a banner image (JPG, PNG or WEBP) or paste a URL"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className={buttonPrimaryClass}>
              {busy ? "Saving…" : form.id ? "Update Banner" : "+ Add Banner"}
            </button>
            {form.id && (
              <button
                type="button"
                disabled={busy}
                className={buttonDangerClass}
                onClick={() => {
                  setForm(EMPTY);
                  setNotice(null);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <ul className="mt-5 space-y-2">
        {(images ?? []).map((item, index) => (
          <li key={item.id} className={`${cardClass} flex items-center gap-3 px-4 py-3`}>
            <span className="flex flex-col gap-1">
              <button
                type="button"
                disabled={busy || index === 0}
                aria-label={`Move banner ${index + 1} up`}
                title="Move up (earlier in slider)"
                className="rounded-md border border-zinc-400/40 px-2 py-0.5 text-xs font-bold text-slate-500 transition hover:bg-zinc-500/10 disabled:opacity-30"
                onClick={() => void move(item.id, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                disabled={busy || index === (images ?? []).length - 1}
                aria-label={`Move banner ${index + 1} down`}
                title="Move down (later in slider)"
                className="rounded-md border border-zinc-400/40 px-2 py-0.5 text-xs font-bold text-slate-500 transition hover:bg-zinc-500/10 disabled:opacity-30"
                onClick={() => void move(item.id, 1)}
              >
                ↓
              </button>
            </span>
            {item.image ? (
              <a
                href={item.image}
                target="_blank"
                rel="noopener noreferrer"
                title="Open full preview"
                className="shrink-0 overflow-hidden rounded-lg border border-zinc-400/30"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.image}
                  alt={`Banner ${index + 1} preview`}
                  className="h-12 w-20 object-cover transition hover:opacity-90"
                />
              </a>
            ) : null}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-[#111113] admin-dark:text-zinc-100">
                Banner {index + 1}
              </span>
              <span className="block truncate text-xs text-slate-500">
                {item.isActive ? "Visible in slider" : "Hidden from slider"}
              </span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                item.isActive
                  ? "bg-emerald-500/10 text-emerald-600"
                  : "bg-zinc-500/10 text-slate-500"
              }`}
            >
              {item.isActive ? "Active" : "Disabled"}
            </span>
            <button
              type="button"
              disabled={busy}
              aria-label={item.isActive ? `Disable banner ${index + 1}` : `Enable banner ${index + 1}`}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                item.isActive
                  ? "border-yellow-500/40 text-yellow-600 hover:bg-yellow-500/10"
                  : "border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10"
              }`}
              onClick={() => void toggleActive(item)}
            >
              {item.isActive ? "Disable" : "Enable"}
            </button>
            <button
              type="button"
              disabled={busy}
              aria-label={`Edit banner ${index + 1}`}
              className={buttonPrimaryClass}
              onClick={() => startEdit(item)}
            >
              Edit
            </button>
            <button
              type="button"
              disabled={busy}
              aria-label={`Delete banner ${index + 1}`}
              className={buttonDangerClass}
              onClick={() => void remove(item.id)}
            >
              ✕
            </button>
          </li>
        ))}
        {(images ?? []).length === 0 && images !== null && (
          <li className="rounded-xl border border-dashed border-neutral-300 p-6 text-center text-xs font-semibold text-slate-500 admin-dark:border-zinc-700">
            No banners yet. Upload your first banner image above.
          </li>
        )}
      </ul>

      {notice && (
        <p role="status" className={noticeClass(notice)}>
          {notice.text}
        </p>
      )}
    </section>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { AccessLoading, AccessMessage } from "@/components/auth/AccessGuard";
import {
  useAdminGate,
  noticeClass,
  cardClass,
  inputClass,
  buttonPrimaryClass,
  buttonDangerClass,
  type Notice,
} from "@/components/admin/admin-ui";
import { MediaUploadField } from "@/components/admin/MediaUploadField";

type SuccessImage = {
  id: string;
  title: string;
  caption: string | null;
  image: string | null;
  isActive: boolean;
  order: number;
};

const EMPTY = { id: "", title: "", caption: "", image: "" };

export default function SuccessGalleryPage() {
  const gate = useAdminGate();
  const [images, setImages] = useState<SuccessImage[] | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/success-gallery", {
        cache: "no-store",
        headers: gate.headers,
      });
      const data = (await response.json()) as { images?: SuccessImage[] };
      setImages(data.images ?? []);
    } catch {
      setImages([]);
    }
  }, []);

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
      <AccessLoading label="Loading success gallery…" />
    );
  }

  async function save() {
    if (!form.image.trim()) {
      setNotice({ kind: "error", text: "Upload or paste a success image." });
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
        images?: SuccessImage[];
      } | null;
      if (!response.ok) {
        setNotice({ kind: "error", text: data?.error ?? "Failed to save." });
        return;
      }
      setImages(data?.images ?? []);
      const wasEdit = Boolean(form.id);
      setForm(EMPTY);
      setNotice({
        kind: "success",
        text: wasEdit
          ? "Image updated. The home page now shows the latest version."
          : "Image added to the Success of MediSpark slider.",
      });
    } catch {
      setNotice({ kind: "error", text: "Network error — could not save the image." });
    } finally {
      setBusy(false);
    }
  }

  function startEdit(item: SuccessImage) {
    setForm({
      id: item.id,
      title: item.title ?? "",
      caption: item.caption ?? "",
      image: item.image ?? "",
    });
    setNotice(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggleActive(item: SuccessImage) {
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
        images?: SuccessImage[];
      } | null;
      if (!response.ok) {
        setNotice({ kind: "error", text: data?.error ?? "Failed to update." });
        return;
      }
      setImages(data?.images ?? []);
      setNotice({
        kind: "success",
        text: `Image ${item.isActive ? "hidden from" : "visible on"} the home page.`,
      });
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
        images?: SuccessImage[];
      } | null;
      if (!response.ok) {
        setNotice({ kind: "error", text: data?.error ?? "Failed to reorder." });
        return;
      }
      setImages(data?.images ?? []);
      setNotice({ kind: "success", text: "Slider order updated on the home page." });
    } catch {
      setNotice({ kind: "error", text: "Network error — could not reorder." });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this image?")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/success-gallery", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", ...gate.headers },
        body: JSON.stringify({ id }),
      });
      const data = (await response.json().catch(() => null)) as {
        images?: SuccessImage[];
      } | null;
      if (data?.images) setImages(data.images);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#0b1e3a] admin-dark:text-white">
            Success Gallery
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 admin-dark:text-slate-400">
            Images under the &ldquo;Success of MediSpark&rdquo; heading on the home page — list order is the slide order. Active images appear automatically.
          </p>
        </div>
      </header>

      <div className={`${cardClass} mt-5 p-4 sm:p-5`}>
        <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400">
          {form.id ? "Update image" : "Add image"}
        </h3>
        <form
          className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className="sm:col-span-2">
            <MediaUploadField
              id="sg-image"
              label="Success image"
              value={form.image}
              onChange={(url) => setForm({ ...form, image: url })}
              directory="success-gallery"
              preview
            />
          </div>
          <div className="sm:col-span-2">
            <label className="sr-only" htmlFor="sg-title">
              Title
            </label>
            <input
              id="sg-title"
              className={inputClass}
              placeholder="Title (optional)"
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="sr-only" htmlFor="sg-caption">
              Caption
            </label>
            <input
              id="sg-caption"
              className={inputClass}
              placeholder="Caption / short note (optional)"
              value={form.caption}
              onChange={(event) => setForm({ ...form, caption: event.target.value })}
            />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className={buttonPrimaryClass}>
              {busy ? "Saving…" : form.id ? "Update Image" : "+ Add Image"}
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
                aria-label={`Move ${item.title || "image"} up`}
                title="Move up (earlier in slider)"
                className="rounded-md border border-zinc-400/40 px-2 py-0.5 text-xs font-bold text-slate-500 transition hover:bg-zinc-500/10 disabled:opacity-30"
                onClick={() => void move(item.id, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                disabled={busy || index === (images ?? []).length - 1}
                aria-label={`Move ${item.title || "image"} down`}
                title="Move down (later in slider)"
                className="rounded-md border border-zinc-400/40 px-2 py-0.5 text-xs font-bold text-slate-500 transition hover:bg-zinc-500/10 disabled:opacity-30"
                onClick={() => void move(item.id, 1)}
              >
                ↓
              </button>
            </span>
            {item.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.image}
                alt={item.title || "Success image"}
                className="h-12 w-16 shrink-0 rounded-md border border-zinc-400/30 object-cover"
              />
            ) : null}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-[#0b1e3a] admin-dark:text-zinc-100">
                {item.title || "Untitled image"}
              </span>
              <span className="block truncate text-xs text-slate-500">
                Slide {index + 1}{item.caption ? ` · ${item.caption}` : ""}{!item.isActive ? " · hidden" : ""}
              </span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                item.isActive
                  ? "bg-emerald-500/10 text-emerald-600"
                  : "bg-zinc-500/10 text-slate-500"
              }`}
            >
              {item.isActive ? "Active" : "Hidden"}
            </span>
            <button
              type="button"
              disabled={busy}
              aria-label={item.isActive ? `Hide ${item.title || "image"}` : `Show ${item.title || "image"}`}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                item.isActive
                  ? "border-yellow-500/40 text-yellow-600 hover:bg-yellow-500/10"
                  : "border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10"
              }`}
              onClick={() => void toggleActive(item)}
            >
              {item.isActive ? "Hide" : "Show"}
            </button>
            <button
              type="button"
              disabled={busy}
              aria-label={`Edit ${item.title || "image"}`}
              className={buttonPrimaryClass}
              onClick={() => startEdit(item)}
            >
              Edit
            </button>
            <button
              type="button"
              disabled={busy}
              aria-label={`Delete ${item.title || "image"}`}
              className={buttonDangerClass}
              onClick={() => void remove(item.id)}
            >
              ✕
            </button>
          </li>
        ))}
        {(images ?? []).length === 0 && images !== null && (
          <li className="rounded-xl border border-dashed border-neutral-300 p-6 text-center text-xs font-semibold text-slate-500 admin-dark:border-zinc-700">
            No success images yet.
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

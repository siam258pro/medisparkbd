"use client";

import { useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  useAdminGate,
  inputClass,
  labelClass,
  buttonSecondaryClass,
} from "./admin-ui";

type MediaUploadFieldProps = {
  id: string;
  label?: string;
  value: string;
  onChange: (url: string) => void;
  /** Storage directory on the media server, e.g. "courses" or "jerseys". */
  directory?: string;
  accept?: string;
  /** Show an image preview when the value looks like an image URL. */
  preview?: boolean;
  placeholder?: string;
};

const DEFAULT_ACCEPT =
  "image/png,image/jpeg,image/jpg,image/webp,image/gif,image/svg+xml,image/avif,.png,.jpg,.jpeg,.webp,.gif,.svg,.avif,.ico,audio/mpeg,audio/mp4,audio/aac,audio/ogg,.pdf,.mp3,.m4a,.aac,.ogg,.opus,.wav";

function isImageUrl(url: string): boolean {
  return /\.(png|jpe?g|webp|gif|svg|avif|ico)(\?|$)/i.test(url);
}

const ALLOWED_IMAGE_EXTS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".svg",
  ".avif",
  ".ico",
]);
const ALLOWED_MEDIA_EXTS = new Set([
  ...ALLOWED_IMAGE_EXTS,
  ".pdf",
  ".mp3",
  ".m4a",
  ".aac",
  ".ogg",
  ".opus",
  ".wav",
]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_MEDIA_BYTES = 512 * 1024 * 1024;

/**
 * Text field + direct file upload for media URLs. Picking a file uploads it
 * to the Azure VM media service (/api/uploads → medifiles) and stores the
 * returned URL; the text input stays editable for manual/paste use.
 */
export function MediaUploadField({
  id,
  label,
  value,
  onChange,
  directory = "misc",
  accept = DEFAULT_ACCEPT,
  preview = false,
  placeholder = "Paste a URL or upload a file",
}: MediaUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const gate = useAdminGate();
  const { user } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);

  async function getAuthToken(): Promise<string | null> {
    if (gate.token) return gate.token;
    if (user) {
      try {
        return await user.getIdToken();
      } catch {
        return null;
      }
    }
    return null;
  }

  async function uploadFile(file: File) {
    setError(null);
    const dot = file.name.lastIndexOf(".");
    const ext = dot === -1 ? "" : file.name.slice(dot).toLowerCase();
    if (!ALLOWED_MEDIA_EXTS.has(ext)) {
      setError(
        `Unsupported file type "${ext || "unknown"}". Use JPG, JPEG, PNG, WEBP, GIF, SVG, AVIF, PDF or audio.`,
      );
      return;
    }
    if (file.size === 0) {
      setError("The selected file is empty.");
      return;
    }
    const isImage = ALLOWED_IMAGE_EXTS.has(ext);
    if (isImage && file.size > MAX_IMAGE_BYTES) {
      setError("Image is too large. The maximum image size is 10 MB.");
      return;
    }
    if (!isImage && file.size > MAX_MEDIA_BYTES) {
      setError("File is too large. The maximum file size is 512 MB.");
      return;
    }
    const token = await getAuthToken();
    if (!token) {
      setError("Not authorized — please sign in as an admin.");
      return;
    }
    // Immediate local preview so user sees the selection while it uploads.
    if (isImage || file.type.startsWith("image/")) {
      try {
        const objectUrl = URL.createObjectURL(file);
        setLocalPreview((previous) => {
          if (previous) URL.revokeObjectURL(previous);
          return objectUrl;
        });
      } catch {
        setLocalPreview(null);
      }
    } else {
      setLocalPreview(null);
    }
    setUploading(true);
    try {
      const query = new URLSearchParams({ dir: directory, name: file.name });
      if (value) query.append("previousUrl", value);

      const response = await fetch(`/api/uploads?${query.toString()}`, {
        method: "POST",
        body: file,
        headers: { 
          Authorization: `Bearer ${token}`,
          "Content-Type": file.type || "application/octet-stream"
        },
      });
      const data = (await response.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!response.ok || !data.url) {
        throw new Error(data.error || "Upload failed.");
      }
      // Success: keep the permanent URL as preview source.
      setLocalPreview((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return null;
      });
      onChange(data.url);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "Upload failed.",
      );
      // Keep local preview for error visibility
    } finally {
      setUploading(false);
    }
  }

  // Determine preview source: permanent URL wins, else local object URL during upload
  const previewSrc = localPreview ?? (value && isImageUrl(value) ? value : null);
  const showPreview = preview && previewSrc;

  return (
    <div>
      {label ? <span className={labelClass}>{label}</span> : null}
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={id}
          className={inputClass}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          // Support JPG, JPEG, PNG, WEBP explicitly — accept already covers these
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void uploadFile(file);
            // Reset so same file can be re-selected after error
            event.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={uploading}
          className={`${buttonSecondaryClass} shrink-0 whitespace-nowrap disabled:opacity-50`}
          onClick={() => inputRef.current?.click()}
          aria-label="Upload image"
        >
          {uploading ? "Uploading…" : "⬆ Upload"}
        </button>
        {uploading && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#c8102e] admin-dark:text-[#f4a3ae]">
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" aria-hidden />
            Uploading…
          </span>
        )}
      </div>
      {error ? (
        <p className="mt-1 text-xs font-semibold text-red-600 admin-dark:text-red-400" role="alert">{error}</p>
      ) : null}
      {showPreview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={previewSrc!}
          alt="Preview"
          className="mt-2 h-20 w-auto rounded-lg border border-neutral-200 object-contain admin-dark:border-zinc-700"
          onError={() => setLocalPreview(null)}
        />
      ) : preview && uploading && localPreview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={localPreview}
          alt="Preview (uploading)"
          className="mt-2 h-20 w-auto rounded-lg border border-neutral-200 object-contain opacity-70 admin-dark:border-zinc-700"
        />
      ) : null}
      {preview && value && !isImageUrl(value) && !localPreview && value.startsWith("http") ? (
        <p className="mt-1 text-xs text-slate-500 admin-dark:text-slate-400">Preview unavailable — file will open on click.</p>
      ) : null}
    </div>
  );
}

export default MediaUploadField;

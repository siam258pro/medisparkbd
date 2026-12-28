// Favicon / PWA app-icon processing.
//
// Every PWA asset (192, 512, maskable, apple-touch, favicon.ico) is generated
// from the single favicon the admin uploads, so replacing the favicon updates
// the browser tab, bookmarks, manifest icons and installed-app icons together.
// Generated variants are served through /api/pwa/icon/[variant] (versioned with
// ?v=<faviconUpdatedAt>), which keeps old browser/PWA caches from sticking.

import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { fetchUpload, MEDIA_FILES_BASE_URL } from "@/lib/storage";
import type { FaviconVariant } from "@/lib/favicon-versions";

const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
const ICON_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const SOURCE_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_ICON_CACHE_ENTRIES = 80;
const MAX_SOURCE_CACHE_ENTRIES = 20;

type RenderedIcon = { body: Buffer; contentType: string; at: number };

const iconCache = new Map<string, RenderedIcon>();
const sourceCache = new Map<string, { body: Buffer; at: number }>();

function isPng(buf: Buffer): boolean {
  return (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

function isIco(buf: Buffer): boolean {
  return (
    buf.length >= 6 &&
    buf[0] === 0x00 &&
    buf[1] === 0x00 &&
    buf[2] === 0x01 &&
    buf[3] === 0x00 &&
    buf.readUInt16LE(4) > 0
  );
}

function looksLikeSvg(buf: Buffer): boolean {
  const head = buf.subarray(0, Math.min(buf.length, 2048)).toString("utf8").toLowerCase();
  return head.includes("<svg");
}

function looksLikeRaster(buf: Buffer): boolean {
  if (isPng(buf)) return true;
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  if (buf.length >= 6) {
    const head = buf.subarray(0, 6).toString("ascii");
    if (head.startsWith("GIF87a") || head.startsWith("GIF89a")) return true;
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return true;
  }
  if (buf.length >= 12 && buf.subarray(4, 8).toString("ascii") === "ftyp") {
    const brands = buf.subarray(0, Math.min(buf.length, 64)).toString("ascii").toLowerCase();
    if (brands.includes("avif") || brands.includes("heic") || brands.includes("mif1")) return true;
  }
  return false;
}

/** Convert a Windows BMP/DIB icon frame (inside an .ico) to PNG via sharp. */
async function dibToPng(dib: Buffer): Promise<Buffer> {
  if (dib.length < 40) throw new Error("Invalid ICO bitmap frame.");
  const headerSize = dib.readUInt32LE(0);
  const width = Math.abs(dib.readInt32LE(4));
  const rawHeight = dib.readInt32LE(8);
  const bitCount = dib.readUInt16LE(14);
  const compression = dib.readUInt32LE(16);
  if (width <= 0 || width > 2048 || headerSize < 40 || dib.length < headerSize) {
    throw new Error("Invalid ICO bitmap frame.");
  }
  if (compression !== 0 || (bitCount !== 24 && bitCount !== 32)) {
    throw new Error("Unsupported ICO frame encoding. Use a PNG-based ICO or a PNG/SVG image.");
  }
  const absRawHeight = Math.abs(rawHeight);
  const topDown = rawHeight < 0;
  const pixelStride = Math.floor((bitCount * width + 31) / 32) * 4;
  const maskStride = Math.floor((width + 31) / 32) * 4;
  const available = dib.length - headerSize;
  const fits = (h: number, includeMask: boolean) =>
    h > 0 && pixelStride * h + (includeMask ? maskStride * h : 0) <= available;
  const candidates =
    absRawHeight % 2 === 0 ? [absRawHeight / 2, absRawHeight] : [absRawHeight];
  const height =
    candidates.find((h) => fits(h, true)) ??
    candidates.find((h) => fits(h, false)) ??
    0;
  if (!height || height > 2048) throw new Error("Invalid ICO bitmap frame.");

  const bytesPerPixel = bitCount / 8;
  const rgba = Buffer.alloc(width * height * 4);
  let hasAlpha = false;
  for (let y = 0; y < height; y += 1) {
    const srcRow = topDown ? y : height - 1 - y;
    const rowStart = headerSize + srcRow * pixelStride;
    for (let x = 0; x < width; x += 1) {
      const src = rowStart + x * bytesPerPixel;
      const dst = (y * width + x) * 4;
      const b = dib[src] ?? 0;
      const g = dib[src + 1] ?? 0;
      const r = dib[src + 2] ?? 0;
      const a = bitCount === 32 ? (dib[src + 3] ?? 0) : 255;
      if (a > 0) hasAlpha = true;
      rgba[dst] = r;
      rgba[dst + 1] = g;
      rgba[dst + 2] = b;
      rgba[dst + 3] = a;
    }
  }
  const maskStart = headerSize + pixelStride * height;
  if (!hasAlpha && maskStart + maskStride * height <= dib.length) {
    for (let y = 0; y < height; y += 1) {
      const maskRow = maskStart + (height - 1 - y) * maskStride;
      for (let x = 0; x < width; x += 1) {
        const bit = (dib[maskRow + (x >> 3)] >> (7 - (x & 7))) & 1;
        rgba[(y * width + x) * 4 + 3] = bit ? 0 : 255;
      }
    }
  } else if (!hasAlpha) {
    for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  }
  return sharp(rgba, { raw: { width, height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** Extract the highest-resolution frame from an .ico as a PNG buffer. */
export async function icoToPng(buf: Buffer): Promise<Buffer> {
  if (!isIco(buf)) throw new Error("Invalid ICO file.");
  const count = buf.readUInt16LE(4);
  if (count > 256) throw new Error("Invalid ICO file.");
  let best: { width: number; height: number; bits: number; offset: number; size: number } | null =
    null;
  for (let i = 0; i < count; i += 1) {
    const entry = 6 + i * 16;
    if (entry + 16 > buf.length) break;
    const width = buf[entry] || 256;
    const height = buf[entry + 1] || 256;
    const bits = buf.readUInt16LE(entry + 6);
    const size = buf.readUInt32LE(entry + 8);
    const offset = buf.readUInt32LE(entry + 12);
    if (size === 0 || offset + size > buf.length) continue;
    const score = width * height * 100 + bits;
    if (!best || score > best.width * best.height * 100 + best.bits) {
      best = { width, height, bits, offset, size };
    }
  }
  if (!best) throw new Error("Invalid ICO file.");
  const frame = buf.subarray(best.offset, best.offset + best.size);
  if (isPng(frame)) return Buffer.from(frame);
  return dibToPng(frame);
}

async function readSourceBytes(faviconUrl: string): Promise<Buffer> {
  const cached = sourceCache.get(faviconUrl);
  if (cached && Date.now() - cached.at < SOURCE_CACHE_TTL_MS) return cached.body;

  let buffer: Buffer;
  const clean = faviconUrl.split(/[?#]/)[0];
  if (clean.startsWith("/api/files/")) {
    const id = clean.slice("/api/files/".length);
    const upload = await fetchUpload(id);
    if (!upload) throw new Error("Favicon source file not found.");
    buffer = upload.data;
  } else {
    let target = faviconUrl;
    if (target.startsWith("/")) {
      const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://app.medisparkbd.com").replace(
        /\/+$/,
        "",
      );
      target = `${base}${target}`;
    } else if (!/^https?:\/\//i.test(target)) {
      target = `${MEDIA_FILES_BASE_URL}/${target.replace(/^\/+/, "")}`;
    }
    const res = await fetch(target, {
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`Could not load the favicon source (${res.status}).`);
    const declared = Number(res.headers.get("content-length") || 0);
    if (declared > MAX_SOURCE_BYTES) throw new Error("Favicon source file is too large.");
    buffer = Buffer.from(await res.arrayBuffer());
  }
  if (buffer.length === 0 || buffer.length > MAX_SOURCE_BYTES) {
    throw new Error("Favicon source file is empty or too large.");
  }
  if (isIco(buffer)) {
    buffer = await icoToPng(buffer);
  }
  if (sourceCache.size >= MAX_SOURCE_CACHE_ENTRIES) {
    const oldest = sourceCache.keys().next();
    if (!oldest.done) sourceCache.delete(oldest.value);
  }
  sourceCache.set(faviconUrl, { body: buffer, at: Date.now() });
  return buffer;
}

function sharpInput(source: Buffer) {
  return sharp(source, {
    failOn: "none",
    density: 768,
    limitInputPixels: 268_402_689,
  });
}

async function averageColor(source: Buffer): Promise<{ r: number; g: number; b: number }> {
  try {
    const { data } = await sharpInput(source)
      .resize(1, 1, { fit: "fill" })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    if (data.length >= 4 && data[3] >= 128) {
      return { r: data[0], g: data[1], b: data[2] };
    }
  } catch {
    // fall through to white
  }
  return { r: 255, g: 255, b: 255 };
}

async function renderContain(source: Buffer, size: number): Promise<Buffer> {
  return sharpInput(source)
    .resize(size, size, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9, palette: false })
    .toBuffer();
}

async function renderOnBackground(
  source: Buffer,
  size: number,
  innerRatio: number,
  background: { r: number; g: number; b: number },
): Promise<Buffer> {
  const innerSize = Math.max(1, Math.round(size * innerRatio));
  const inner = await sharpInput(source)
    .resize(innerSize, innerSize, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9, palette: false })
    .toBuffer();
  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: { ...background, alpha: 1 },
    },
  })
    .composite([{ input: inner, gravity: "center" }])
    .png({ compressionLevel: 9, palette: false })
    .toBuffer();
}

function buildIco(frames: Array<{ size: number; png: Buffer }>): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);
  const entries = Buffer.alloc(16 * frames.length);
  let offset = 6 + entries.length;
  for (let i = 0; i < frames.length; i += 1) {
    const { size, png } = frames[i];
    const entry = i * 16;
    entries.writeUInt8(size >= 256 ? 0 : size, entry);
    entries.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    entries.writeUInt8(0, entry + 2);
    entries.writeUInt8(0, entry + 3);
    entries.writeUInt16LE(1, entry + 4);
    entries.writeUInt16LE(32, entry + 6);
    entries.writeUInt32LE(png.length, entry + 8);
    entries.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  }
  return Buffer.concat([header, entries, ...frames.map((f) => f.png)]);
}

export async function renderFaviconVariant(
  source: Buffer,
  variant: FaviconVariant,
): Promise<{ body: Buffer; contentType: string }> {
  if (variant === "favicon-ico") {
    const frames: Array<{ size: number; png: Buffer }> = [];
    for (const size of [16, 32, 48]) {
      frames.push({ size, png: await renderContain(source, size) });
    }
    return { body: buildIco(frames), contentType: "image/x-icon" };
  }
  if (variant === "maskable-192" || variant === "maskable-512") {
    const size = variant === "maskable-192" ? 192 : 512;
    const background = await averageColor(source);
    return {
      body: await renderOnBackground(source, size, 0.8, background),
      contentType: "image/png",
    };
  }
  if (variant === "apple-touch") {
    const background = await averageColor(source);
    return {
      body: await renderOnBackground(source, 180, 0.86, background),
      contentType: "image/png",
    };
  }
  const sizes: Record<string, number> = {
    "icon-192": 192,
    "icon-512": 512,
    "favicon-48": 48,
    "favicon-32": 32,
    "favicon-16": 16,
  };
  const size = sizes[variant] ?? 192;
  return { body: await renderContain(source, size), contentType: "image/png" };
}

/** Render (and memoize) a favicon variant for the given source URL/version. */
export async function getFaviconVariant(
  faviconUrl: string,
  version: number | null,
  variant: FaviconVariant,
): Promise<{ body: Buffer; contentType: string }> {
  const key = `${faviconUrl}|${version ?? 0}|${variant}`;
  const hit = iconCache.get(key);
  if (hit && Date.now() - hit.at < ICON_CACHE_TTL_MS) {
    return { body: hit.body, contentType: hit.contentType };
  }
  const source = await readSourceBytes(faviconUrl);
  const rendered = await renderFaviconVariant(source, variant);
  if (iconCache.size >= MAX_ICON_CACHE_ENTRIES) {
    const oldest = iconCache.keys().next();
    if (!oldest.done) iconCache.delete(oldest.value);
  }
  iconCache.set(key, { ...rendered, at: Date.now() });
  return rendered;
}

/**
 * Normalize an admin-uploaded favicon into a single decodable source image.
 * Raster/ICO inputs become a PNG; SVG is preserved as-is (rendered safely
 * to raster by sharp whenever a variant is requested).
 */
export async function normalizeFaviconUpload(
  file: File,
): Promise<{ buffer: Buffer; fileName: string; extension: string }> {
  const raw = Buffer.from(await file.arrayBuffer());
  if (raw.length === 0) throw new Error("The selected favicon file is empty.");
  if (raw.length > MAX_SOURCE_BYTES) throw new Error("Favicon file is too large.");
  const stamp = `${Date.now()}-${randomUUID().slice(0, 8)}`;

  if (looksLikeSvg(raw)) {
    return { buffer: raw, fileName: `favicon-${stamp}.svg`, extension: ".svg" };
  }

  let source: Buffer = raw;
  if (isIco(raw)) {
    try {
      source = await icoToPng(raw);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not decode the ICO file.";
      throw new Error(message);
    }
  }
  if (!looksLikeRaster(source)) {
    throw new Error(
      "Unsupported favicon image. Upload a PNG, JPG, WEBP, GIF, SVG or ICO file.",
    );
  }
  try {
    const png = await sharp(source, { failOn: "error", limitInputPixels: 268_402_689 })
      .rotate()
      .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
      .png({ compressionLevel: 9, palette: false })
      .toBuffer();
    return { buffer: png, fileName: `favicon-${stamp}.png`, extension: ".png" };
  } catch {
    throw new Error(
      "Could not process the favicon image. Upload a valid PNG, JPG, WEBP, GIF, SVG or ICO file.",
    );
  }
}

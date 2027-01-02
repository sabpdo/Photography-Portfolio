// Client-side photo upload helpers for the admin page.
//
// Why this exists: a single camera JPEG is often 6–15 MB, and Vercel
// rejects any request body over ~4.5 MB with a plain-text
// "413 Request Entity Too Large" before our route ever runs. The old code
// posted the raw file and then called r.json() on that plain text, which
// crashed with "Unexpected token 'R' ... is not valid JSON".
//
// Fix, in order:
//  1. Shrink/compress in the browser to well under the limit
//     (max 3000px long edge, ~3.4 MB) — the site never serves wider
//     than 2400px, so nothing visible is lost.
//  2. Upload straight from the browser to Vercel Blob (direct upload),
//     so the file never passes through a serverless function body.
//  3. If direct upload is unavailable, fall back to the old multipart
//     POST — safe now that the file is under the limit.
//  4. Never assume a response is JSON; every failure becomes a plain
//     sentence the admin UI can show next to the photo, with retry.
import {upload} from "@vercel/blob/client";

export const MAX_UPLOAD_BYTES = 3_400_000; // safely under Vercel's ~4.5 MB body limit
export const MAX_UPLOAD_EDGE = 3000;

export type PreparedUpload = {
  file: File;
  resized: boolean;
  originalBytes: number;
};

const mb = (n: number) => `${(n / 1_000_000).toFixed(1)} MB`;

/** Parse a response body as JSON if it is JSON; otherwise return null. */
export async function readJsonSafe(r: Response): Promise<any | null> {
  const text = await r.text().catch(() => "");
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null; // e.g. Vercel's plain-text 413 page
  }
}

/** Plain-language message for a failed request, whatever the server sent. */
export function friendlyHttpError(status: number, serverError?: string): string {
  if (serverError) return serverError;
  if (status === 413)
    return "That photo was still too large to upload. Try exporting it as a smaller JPEG, then retry.";
  if (status === 401) return "Session expired — log in again, then retry.";
  if (status === 0) return "No connection — check your internet, then retry.";
  return `Upload failed (${status}). Please retry.`;
}

async function decodeImage(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, {imageOrientation: "from-image"});
  } catch {
    // Older Safari / formats createImageBitmap rejects (some HEIC).
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Return a version of `file` that is safe to upload. The file is
 * ALWAYS re-encoded through a canvas, even when already small:
 * uploading original bytes put camera EXIF (including GPS) into a
 * public Blob object. Canvas output carries no EXIF. Dimensions are
 * preserved up to the upload edge cap; quality starts high and only
 * steps down if the result is over the byte cap.
 * Throws a plain-language Error when the browser can't read the image.
 */
export async function prepareImageForUpload(file: File): Promise<PreparedUpload> {
  let bitmap: ImageBitmap | HTMLImageElement;
  try {
    bitmap = await decodeImage(file);
  } catch {
    // Never fall back to original bytes: they may carry EXIF/GPS
    // into public Blob storage.
    throw new Error(
      `"${file.name}" couldn't be read by this browser, so it wasn't ` +
        `uploaded. Export it as a JPEG and try again.`
    );
  }
  const width = "naturalWidth" in bitmap ? bitmap.naturalWidth : bitmap.width;
  const height = "naturalHeight" in bitmap ? bitmap.naturalHeight : bitmap.height;
  const longEdge = Math.max(width, height);

  // Keep transparency for PNG/WebP sources when we can; photos become JPEG.
  const keepAlpha = /image\/(png|webp)/.test(file.type);
  // Keep the original dimensions when within the cap (the canvas
  // pass is for EXIF stripping, not shrinking); larger files cap at
  // MAX_UPLOAD_EDGE as before.
  let edge = Math.min(MAX_UPLOAD_EDGE + 400, longEdge);
  let best: Blob | null = null;
  let usedEdge = edge;
  for (let attempt = 0; attempt < 4 && !best; attempt++) {
    usedEdge = edge;
    const scale = edge / longEdge;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) break;
    if (!keepAlpha) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap as CanvasImageSource, 0, 0, canvas.width, canvas.height);
    if (keepAlpha) {
      best = await canvasBlob(canvas, "image/webp", 0.9);
      if (best && best.type !== "image/webp") best = null; // Safari fallback quirk
      if (best && best.size > MAX_UPLOAD_BYTES) best = null;
      if (!best) {
        const png = await canvasBlob(canvas, "image/png");
        if (png && png.size <= MAX_UPLOAD_BYTES) best = png;
      }
    } else {
      for (const quality of [0.92, 0.88, 0.82, 0.76, 0.7, 0.62]) {
        const blob = await canvasBlob(canvas, "image/jpeg", quality);
        if (blob && blob.size <= MAX_UPLOAD_BYTES) {
          best = blob;
          break;
        }
        if (blob && (!best || blob.size < best.size)) best = blob;
      }
      if (best && best.size > MAX_UPLOAD_BYTES) best = null;
    }
    edge = Math.round(edge * 0.75); // still too big: smaller dimensions, retry
  }
  if ("close" in bitmap) bitmap.close();
  if (!best)
    throw new Error(
      `Couldn't shrink "${file.name}" (${mb(file.size)}) enough to upload. ` +
        `Export it as a smaller JPEG and try again.`
    );
  const ext = best.type === "image/png" ? "png" : best.type === "image/webp" ? "webp" : "jpg";
  const name = file.name.replace(/\.[^.]+$/, "") + "." + ext;
  return {
    file: new File([best], name, {type: best.type}),
    resized: usedEdge < longEdge,
    originalBytes: file.size,
  };
}

const safePathname = (name: string) =>
  "photos/" +
  Date.now() +
  "-" +
  name.replace(/[^\w.\-]+/g, "-").replace(/^-+/, "") ;

/**
 * Upload one prepared file and return its public URL.
 * Direct browser→Blob first; multipart through our route as fallback.
 * `onProgress` receives 0–100 when the transport reports it.
 */
export async function uploadPhotoFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  let directError: unknown = null;
  try {
    const blob = await upload(safePathname(file.name), file, {
      access: "public",
      handleUploadUrl: "/api/admin/upload",
      contentType: file.type || "image/jpeg",
      onUploadProgress: ({percentage}) => onProgress?.(Math.round(percentage)),
    });
    onProgress?.(100);
    return blob.url;
  } catch (e) {
    directError = e;
  }
  // Fallback: prepared file is under the body limit, so this can't 413
  // unless something else is wrong — and then we say so plainly.
  try {
    const fd = new FormData();
    fd.append("file", file);
    const r = await fetch("/api/admin/upload", {method: "POST", body: fd});
    const d = await readJsonSafe(r);
    if (!r.ok || !d?.url) throw new Error(friendlyHttpError(r.status, d?.error));
    onProgress?.(100);
    return d.url as string;
  } catch (e) {
    if (e instanceof Error && e.message && !/fetch|network/i.test(e.message)) throw e;
    const msg =
      directError instanceof Error ? directError.message : "";
    throw new Error(
      /401|not logged in|unauthor/i.test(msg)
        ? "Session expired — log in again, then retry."
        : "Upload failed — check your connection, then retry."
    );
  }
}

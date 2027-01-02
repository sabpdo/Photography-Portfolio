import {isAdmin,sameOrigin,csrfRejected} from "@/lib/auth";
import {put} from "@vercel/blob";
import {handleUpload} from "@vercel/blob/client";
import type {HandleUploadBody} from "@vercel/blob/client";

// Two upload paths share this route:
//  1. Direct browser -> Vercel Blob (preferred). The client asks here for
//     a short-lived upload token (JSON body, handled by handleUpload) and
//     then sends the file straight to Blob storage, so no serverless
//     function body limit (~4.5 MB on Vercel) applies. That limit is what
//     produced the plain-text "413 Request Entity Too Large" crash.
//  2. Multipart fallback for when direct upload is unavailable. The
//     client shrinks photos to ~3.4 MB before sending, so this stays
//     under the limit; we still check and answer with JSON, never text.
const MAX_FALLBACK_BYTES = 4_000_000;
const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/heic",
  "image/heif",
];

const jsonError = (error: string, status: number) =>
  Response.json({error}, {status});

export async function POST(req: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN)
    return jsonError("Photo uploads aren't ready yet. Please try again later.", 501);

  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    if (!sameOrigin(req)) return csrfRejected();
    if (!(await isAdmin())) return jsonError("Not logged in", 401);
    let file: File | null = null;
    try {
      const form = await req.formData();
      const value = form.get("file");
      if (value instanceof File) file = value;
    } catch {
      return jsonError("That upload didn't come through. Please retry.", 400);
    }
    if (!file) return jsonError("No photo was attached. Please retry.", 400);
    if (file.size > MAX_FALLBACK_BYTES)
      return jsonError(
        "That photo is still too large to upload this way. " +
          "Try again — it should shrink automatically — or export a smaller JPEG.",
        413
      );
    if (file.type && !ALLOWED_TYPES.includes(file.type))
      return jsonError("That file type can't be uploaded as a photo.", 415);
    try {
      // Defense in depth: the client already re-encodes to strip
      // EXIF, but anything reaching this fallback is re-encoded
      // server-side too, so original camera bytes (GPS included)
      // never land in public Blob storage.
      const sharp = (await import("sharp")).default;
      const input = Buffer.from(await file.arrayBuffer());
      const meta = await sharp(input, {limitInputPixels: 40_000_000})
        .metadata();
      const keepAlpha = file.type === "image/png" ||
        file.type === "image/webp";
      const pipeline = sharp(input, {limitInputPixels: 40_000_000})
        .rotate()
        .resize({width: 3400, height: 3400, fit: "inside",
          withoutEnlargement: true});
      const out = keepAlpha
        ? await pipeline.webp({quality: 90}).toBuffer()
        : await pipeline.jpeg({quality: 90}).toBuffer();
      const ext = keepAlpha ? "webp" : "jpg";
      const name = file.name.replace(/\.[^.]+$/, "") + "." + ext;
      void meta;
      const blob = await put(`photos/${Date.now()}-${name}`, out, {
        access: "public",
        addRandomSuffix: true,
        contentType: keepAlpha ? "image/webp" : "image/jpeg",
      });
      return Response.json({url: blob.url});
    } catch {
      return jsonError("Upload failed. Please retry.", 502);
    }
  }

  // Direct-upload token / completion callback. Auth is checked when the
  // token is minted (that request carries the admin cookie); the
  // completion callback comes from Vercel Blob itself and is verified by
  // handleUpload, so it must not be rejected for lacking a cookie.
  let body: HandleUploadBody;
  try {
    body = (await req.json()) as HandleUploadBody;
  } catch {
    return jsonError("That upload request wasn't understood. Please retry.", 400);
  }
  // Token minting is a browser request and must be same-origin;
  // the completion callback is Vercel Blob calling back and is
  // verified inside handleUpload instead.
  if ((body as any)?.type === "blob.generate-client-token" &&
      !sameOrigin(req)) return csrfRejected();
  try {
    const result = await handleUpload({
      request: req,
      body,
      onBeforeGenerateToken: async (pathname) => {
        if (!(await isAdmin())) throw new Error("Not logged in");
        if (!pathname.startsWith("photos/"))
          throw new Error("Uploads must go to the photos folder.");
        return {
          // Direct-to-Blob bypasses the server re-encode, so only
          // the canvas-prepared types the admin client produces
          // (EXIF already stripped) may use it. Raw camera formats
          // (HEIC/GIF/AVIF originals) must go through the multipart
          // fallback, which re-encodes server-side.
          allowedContentTypes: ["image/jpeg","image/png","image/webp"],
          maximumSizeInBytes: 12_000_000,
          validUntil: Date.now() + 15 * 60_000,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {
        // The admin page records the photo itself once upload() resolves;
        // nothing to do here.
      },
    });
    return Response.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (/not logged in/i.test(message)) return jsonError("Not logged in", 401);
    return jsonError("Upload failed. Please retry.", 400);
  }
}

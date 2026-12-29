import { OG_IMAGE_JPEG_BASE64 } from "@/lib/brand-assets";

export const alt = "Sabrina Do Photography";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

export default function Image() {
  return new Response(Buffer.from(OG_IMAGE_JPEG_BASE64, "base64"), {
    headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}

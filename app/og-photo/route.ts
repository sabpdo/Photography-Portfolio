import { OG_IMAGE_JPEG_BASE64 } from "@/lib/brand-assets";

// README / link-preview photo. Separate path from /opengraph-image
// because that route was served with a year-long immutable cache
// holding a stale broken screenshot.
export const dynamic = "force-static";

export function GET() {
  return new Response(Buffer.from(OG_IMAGE_JPEG_BASE64, "base64"), {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}

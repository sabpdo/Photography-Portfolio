import { MASKABLE_ICON_512_PNG_BASE64 } from "@/lib/brand-assets";

export function GET() {
  return new Response(Buffer.from(MASKABLE_ICON_512_PNG_BASE64, "base64"), {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}

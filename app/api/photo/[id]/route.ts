import crypto from "crypto";
import {cachedPublicContent as cachedContent} from "@/lib/cached-content";
import {clientIp,rateLimit,rateLimitPersistent} from "@/lib/rate-limit";
import {cappedWixUrl,snapPhotoWidth,MAX_PHOTO_WIDTH} from "@/lib/photo-url";

// Protected public photo proxy (Dec 29, 2026). Public pages reference
// /api/photo/<id>?w=<width> instead of the original Wix/Blob URL, so:
//  - originals (up to 3000px uploads / full Wix media) are never
//    listed in HTML or /api/content for a scraper to harvest;
//  - the widest copy anyone can pull is 1600px, quality-capped;
//  - hotlinking from other sites and known AI/image-scraper crawlers
//    are refused, and responses carry noimageindex/noai directives;
//  - hidden/pool photos 404 here even if their id is guessed, because
//    lookup runs over public content only.
// Admin keeps direct original access. A determined scraper can still
// spoof a same-site referer or screenshot — this raises the cost and
// caps the resolution, it cannot make a displayed photo uncopyable.
export const dynamic = "force-dynamic";
// Upstream guards: a hung or oversized origin must not pin a
// function or balloon memory. Capped copies are well under the
// size ceiling; anything bigger is not a legitimate variant.
const UPSTREAM_TIMEOUT_MS = 10000;
const MAX_UPSTREAM_BYTES = 12_000_000;

// Default cap; admin can lower it to 1200 (profile.photoMaxWidth).
// 1600px, no watermark remains the default exactly as Sabrina set it.
const MAX_WIDTH = MAX_PHOTO_WIDTH;

// Training/image-harvest crawlers. Ordinary search indexing of the
// pages themselves is untouched (see app/robots.ts).
const BLOCKED_UA =
  /gptbot|chatgpt-user|claudebot|anthropic-ai|ccbot|google-extended|applebot-extended|meta-externalagent|bytespider|amazonbot|cohere-ai|diffbot|imagesiftbot|omgilibot|perplexitybot|ai2bot|timpibot|youbot/i;

const ALLOWED_HOSTS = [/^static\.wixstatic\.com$/, /\.public\.blob\.vercel-storage\.com$/];

function forbidden() {
  return new Response("Forbidden", {
    status: 403,
    headers: {"x-robots-tag": "noindex, noimageindex, noai, noimageai"},
  });
}

function guard(req: Request): boolean {
  const ua = req.headers.get("user-agent") || "";
  if (BLOCKED_UA.test(ua)) return false;
  // Browsers send Sec-Fetch-Site on image loads: same-origin for this
  // site's own pages, cross-site for a hotlink embed elsewhere.
  const referer = req.headers.get("referer");
  let refAllowed = false;
  if (referer) {
    try {
      const refHost = new URL(referer).host;
      const ownHost = new URL(req.url).host;
      refAllowed =
        refHost === ownHost ||
        refHost === "sabrina-photography.vercel.app" ||
        // Sabrina's own personal site embeds these capped copies.
        refHost === "sabrina-do.vercel.app";
      if (!refAllowed) return false;
    } catch {
      return false;
    }
  }
  // vercel.app subdomains are cross-site to each other, so an
  // allowlisted referer must win over the cross-site check.
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site" && !refAllowed) return false;
  return true;
}

// No shared/CDN caching and browsers must revalidate: the handler
// re-checks that the photo is still public before answering (304
// included), so hiding or deleting a photo stops this URL serving
// it instead of a week-long CDN copy outliving the change. The
// upstream fetch is data-cached server-side, so revalidation stays
// cheap.
const IMAGE_HEADERS = {
  "cache-control": "private, max-age=0, must-revalidate",
  "vercel-cdn-cache-control": "no-store",
  vary: "Referer, Sec-Fetch-Site, Origin",
  "x-robots-tag": "noindex, noimageindex, noai, noimageai",
  "x-content-type-options": "nosniff",
  // Embeddable only where guard() allows the referer (this site and
  // sabrina-do.vercel.app); CORP cannot allowlist a single host.
  "cross-origin-resource-policy": "cross-origin",
  // Lets sabrina-do's WebGL room use these as textures.
  "access-control-allow-origin": "https://sabrina-do.vercel.app",
  "content-disposition": 'inline; filename="sabrina-do-photo.jpg"',
};

async function serveSource(req: Request, source: string, width: number, watermark = false, etag = "") {
  const baseHeaders = etag ? {...IMAGE_HEADERS, etag} : IMAGE_HEADERS;
  // Embedded profile/about image: decode server-side so the data URI
  // itself never ships in a public payload — and run it through the
  // same resize/strip pipeline as every other photo. Returning the
  // raw bytes bypassed the width cap and shipped embedded EXIF.
  const dataMatch = source.match(/^data:(image\/(?:jpeg|png|webp));base64,([\s\S]+)$/);
  if (dataMatch) {
    if (dataMatch[2].length > MAX_UPSTREAM_BYTES * 1.4)
      return new Response("Photo unavailable", {status: 502});
    try {
      const sharp = (await import("sharp")).default;
      const out = await sharp(Buffer.from(dataMatch[2], "base64"),
          {limitInputPixels: 40_000_000})
        .rotate()
        .resize({width, height: width, fit: "inside",
          withoutEnlargement: true})
        .webp({quality: 82})
        .toBuffer();
      return new Response(new Uint8Array(out), {
        headers: {...baseHeaders, "content-type": "image/webp",
          "content-length": String(out.length)},
      });
    } catch {
      return new Response("Photo unavailable", {status: 502});
    }
  }
  let url: URL;
  try {
    url = new URL(source);
  } catch {
    return new Response("Not found", {status: 404});
  }
  if (url.protocol !== "https:" || !ALLOWED_HOSTS.some((re) => re.test(url.host)))
    return new Response("Not found", {status: 404});

  const isWix = url.host === "static.wixstatic.com";
  let upstreamUrl: string;
  if (isWix) {
    // Canonical capped transform, built whether or not the stored
    // URL already carried one — a bare original must never be
    // proxied at full size.
    const capped = cappedWixUrl(source, width);
    if (!capped) return new Response("Not found", {status: 404});
    upstreamUrl = capped;
  } else {
    // Blob originals can be 3000px: resize through Next's optimizer
    // server-side so only the capped copy leaves this route. The
    // optimizer URL (which names the original) is never exposed.
    const origin = new URL(req.url).origin;
    upstreamUrl =
      `${origin}/_next/image?url=${encodeURIComponent(source)}` +
      `&w=${width}&q=82`;
  }
  const upstream = await fetch(upstreamUrl, {
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    headers: {accept: "image/avif,image/webp,image/jpeg,image/png,*/*"},
    // Server-side data cache only; visibility is checked in GET
    // before this runs, so a hidden photo never reaches here.
    next: {revalidate: 86400},
  } as RequestInit).catch(() => null);
  if (!upstream || !upstream.ok || !upstream.body)
    return new Response("Photo unavailable", {status: 502});
  const type = upstream.headers.get("content-type") || "image/jpeg";
  if (!type.startsWith("image/"))
    return new Response("Photo unavailable", {status: 502});
  const declared = Number(upstream.headers.get("content-length") || 0);
  if (declared > MAX_UPSTREAM_BYTES)
    return new Response("Photo unavailable", {status: 502});
  // Wix copies come from the canonical capped transform built above
  // (fit w=h=width, AVIF re-encode upstream, which also drops EXIF).
  // Stream those through a byte-counting cap instead of buffering +
  // sharp-decoding every request — that per-request CPU/memory was
  // the proxy's main cost. Blob/data copies still go through sharp
  // below and are ALWAYS re-encoded: an optimizer can pass a small
  // original through byte-for-byte, EXIF/GPS and PNG text chunks
  // included, and metadata sniffing misses some of those.
  if (isWix && !watermark) {
    let seenBytes = 0;
    const capped = upstream.body.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        seenBytes += chunk.byteLength;
        if (seenBytes > MAX_UPSTREAM_BYTES) {
          controller.error(new Error("upstream too large"));
          return;
        }
        controller.enqueue(chunk);
      },
    }));
    return new Response(capped, {
      headers: {...baseHeaders, "content-type": type,
        ...(declared ? {"content-length": String(declared)} : {})},
    });
  }
  // Buffer with a hard ceiling (an origin lying about or omitting
  // content-length is cut off), then verify the actual pixels:
  // neither Wix's transform nor Next's optimizer is trusted to have
  // capped the copy or stripped metadata. Small originals in
  // particular can pass through an optimizer byte-for-byte, EXIF
  // (including GPS) included — those are re-encoded here.
  const chunks: Uint8Array[] = [];
  let seen = 0;
  const reader = upstream.body.getReader();
  for (;;) {
    const {done, value} = await reader.read().catch(() => ({done: true, value: undefined}));
    if (done) break;
    if (!value) continue;
    seen += value.byteLength;
    if (seen > MAX_UPSTREAM_BYTES) {
      await reader.cancel().catch(() => {});
      return new Response("Photo unavailable", {status: 502});
    }
    chunks.push(value);
  }
  const input = Buffer.concat(chunks);
  const headers: Record<string, string> = {...baseHeaders};
  try {
    const sharp = (await import("sharp")).default;
    // Always re-encode (see above): bounds both dimensions at the
    // cap, applies EXIF
    // orientation, and drops EXIF/IPTC/XMP entirely.
    let pipeline = sharp(input, {limitInputPixels: 40_000_000})
      .rotate()
      .resize({width, height: width, fit: "inside",
        withoutEnlargement: true});
    let out = await pipeline.webp({quality: 82}).toBuffer();
    if (watermark) {
      // Optional, off by default (admin profile setting). Burns a
      // small credit into the served copy only.
      const resized = await sharp(out).metadata();
      const w = resized.width || width;
      const font = Math.max(13, Math.round(w / 42));
      const pad = Math.round(font * 0.7);
      const label = "\u00A9 Sabrina Do";
      const textW = Math.round(label.length * font * 0.62);
      const svg = `<svg width="${textW + pad * 2}" height="${font + pad * 2}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" rx="${pad}" fill="rgba(0,0,0,0.38)"/><text x="50%" y="50%" dy="0.36em" text-anchor="middle" font-family="sans-serif" font-size="${font}" fill="rgba(255,255,255,0.92)">${label}</text></svg>`;
      out = await sharp(out)
        .composite([{input: Buffer.from(svg), gravity: "southeast"}])
        .webp({quality: 82})
        .toBuffer();
    }
    headers["content-type"] = "image/webp";
    headers["content-length"] = String(out.length);
    return new Response(new Uint8Array(out), {headers});
  } catch {
    // Fail closed: unverified bytes never leave the proxy.
    return new Response("Photo unavailable", {status: 502});
  }
}

export async function GET(
  req: Request,
  {params}: {params: Promise<{id: string}>}
) {
  if (!guard(req)) return forbidden();
  const {id} = await params;
  const content = await cachedContent();
  const maxWidth = content.profile?.photoMaxWidth === 1200 ? 1200 : MAX_WIDTH;
  const width = snapPhotoWidth(new URL(req.url).searchParams.get("w"), maxWidth);
  let source = "";
  if (id === "__profile") source = content.profile?.profileImageUrl || "";
  else if (id === "__about") source = content.profile?.aboutImageUrl || "";
  else source = content.photos.find((p) => p.id === id)?.url || "";
  if (!source) return new Response("Not found", {status: 404});
  const watermark =
    !!content.profile?.photoWatermark && !id.startsWith("__");
  // ETag over the exact served variant. Revalidation still runs the
  // public-visibility lookup above, so a 304 is only ever sent for a
  // photo that is public right now.
  const etag = '"' + crypto.createHash("sha256")
    .update(`${source}|${width}|${watermark ? 1 : 0}|${maxWidth}`)
    .digest("hex").slice(0, 32) + '"';
  if (req.headers.get("if-none-match") === etag)
    return new Response(null, {status: 304,
      headers: {...IMAGE_HEADERS, etag}});
  // Rate-limit only actual photo bytes: 404s and 304 revalidations
  // above are cheap and must not burn the budget. The ceiling is
  // sized for shared addresses (office/school/carrier NAT), where
  // 600/min locked out whole networks of ordinary viewers; a single
  // gallery visit pulls a few dozen variants. The in-memory bucket
  // is per serverless instance, so every 50th request flushes a
  // batch of 50 to the persistent Neon limiter, bounding the
  // global rate near the same ceiling without a database write per
  // photo. No DDL here: if the table is absent the persistent
  // check falls back to memory and the per-instance cap still holds.
  const ip = clientIp(req);
  const limit = rateLimit(`photo:${ip}`, 2400, 60 * 1000);
  if (limit.ok && limit.count % 50 === 0) {
    const global = await rateLimitPersistent(
      `photo-global:${ip}`, 2400, 60 * 1000,
      {amount: 50, createTable: false});
    if (!global.ok) {
      limit.ok = false;
      limit.retryAfter = global.retryAfter;
    }
  }
  if (!limit.ok)
    return new Response("Too many requests", {
      status: 429,
      headers: {"retry-after": String(limit.retryAfter),
        "x-robots-tag": "noindex, noimageindex, noai, noimageai"},
    });
  return serveSource(req, source, width, watermark, etag);
}

import {unstable_cache} from "next/cache";
import {getContent} from "@/lib/store";

// Same cached content the page/API use: without this every image
// request paid a Neon round-trip before the upstream fetch even
// started, and a grid of photos meant a grid of DB queries.
const cachedContent=unstable_cache(
 async()=>getContent(false),
 ["photo-content"],
 {revalidate:60,tags:["photo-content"]});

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

const MAX_WIDTH = 1600;
const WIDTHS = [48, 200, 256, 400, 560, 640, 800, 960, 1000, 1100, 1200, 1280, 1400, 1600];
const snapWidth = (raw: string | null) => {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 1400;
  const capped = Math.min(MAX_WIDTH, Math.round(n));
  return WIDTHS.find((w) => w >= capped) ?? MAX_WIDTH;
};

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

const IMAGE_HEADERS = {
  "cache-control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
  "vercel-cdn-cache-control": "public, s-maxage=86400, stale-while-revalidate=604800",
  "x-robots-tag": "noindex, noimageindex, noai, noimageai",
  "x-content-type-options": "nosniff",
  // Embeddable only where guard() allows the referer (this site and
  // sabrina-do.vercel.app); CORP cannot allowlist a single host.
  "cross-origin-resource-policy": "cross-origin",
  // Lets sabrina-do's WebGL room use these as textures.
  "access-control-allow-origin": "https://sabrina-do.vercel.app",
  "content-disposition": 'inline; filename="sabrina-do-photo.jpg"',
};

async function serveSource(req: Request, source: string, width: number) {
  // Embedded profile/about image: decode server-side so the data URI
  // itself never ships in a public payload.
  const dataMatch = source.match(/^data:(image\/(?:jpeg|png|webp));base64,([\s\S]+)$/);
  if (dataMatch) {
    return new Response(Buffer.from(dataMatch[2], "base64"), {
      headers: {...IMAGE_HEADERS, "content-type": dataMatch[1]},
    });
  }
  let url: URL;
  try {
    url = new URL(source);
  } catch {
    return new Response("Not found", {status: 404});
  }
  if (url.protocol !== "https:" || !ALLOWED_HOSTS.some((re) => re.test(url.host)))
    return new Response("Not found", {status: 404});

  let upstreamUrl: string;
  if (url.host === "static.wixstatic.com") {
    // Wix CDN transform: request exactly the capped width.
    upstreamUrl = source
      .replace(/w_\d+,h_\d+/g, `w_${width},h_${width}`)
      .replace(/q_\d+/g, "q_82");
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
    headers: {accept: "image/avif,image/webp,image/jpeg,image/png,*/*"},
  }).catch(() => null);
  if (!upstream || !upstream.ok || !upstream.body)
    return new Response("Photo unavailable", {status: 502});
  const type = upstream.headers.get("content-type") || "image/jpeg";
  if (!type.startsWith("image/"))
    return new Response("Photo unavailable", {status: 502});
  const headers: Record<string, string> = {
    ...IMAGE_HEADERS,
    "content-type": type,
  };
  const length = upstream.headers.get("content-length");
  if (length) headers["content-length"] = length;
  return new Response(upstream.body, {headers});
}

export async function GET(
  req: Request,
  {params}: {params: Promise<{id: string}>}
) {
  if (!guard(req)) return forbidden();
  const {id} = await params;
  const width = snapWidth(new URL(req.url).searchParams.get("w"));
  const content = await cachedContent();
  let source = "";
  if (id === "__profile") source = content.profile?.profileImageUrl || "";
  else if (id === "__about") source = content.profile?.aboutImageUrl || "";
  else source = content.photos.find((p) => p.id === id)?.url || "";
  if (!source) return new Response("Not found", {status: 404});
  return serveSource(req, source, width);
}

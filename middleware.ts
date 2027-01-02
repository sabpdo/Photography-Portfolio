import {NextResponse, type NextRequest} from "next/server";

// Two edge jobs:
// 1. Photo proxy guard. The route handler already refuses hotlinks
//    and AI/image-scraper crawlers; middleware repeats the check so
//    no cache layer can serve a warmed photo past it. Keep in sync
//    with guard() in app/api/photo/[id]/route.ts.
// 2. CSP with a per-request script nonce, so script-src needs no
//    'unsafe-inline'. Next stamps the nonce onto its own scripts
//    when it sees it in the request CSP header. style-src keeps
//    'unsafe-inline': the gallery positions photos with React
//    inline styles, which cannot carry a nonce.
const BLOCKED_UA =
  /gptbot|chatgpt-user|claudebot|anthropic-ai|ccbot|google-extended|applebot-extended|meta-externalagent|bytespider|amazonbot|cohere-ai|diffbot|imagesiftbot|omgilibot|perplexitybot|ai2bot|timpibot|youbot/i;

function photoAllowed(req: NextRequest) {
  const ua = req.headers.get("user-agent") || "";
  if (BLOCKED_UA.test(ua)) return false;
  let refAllowed = false;
  const referer = req.headers.get("referer");
  if (referer) {
    try {
      const refHost = new URL(referer).host;
      refAllowed =
        refHost === req.nextUrl.host ||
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
  if (req.headers.get("sec-fetch-site") === "cross-site" && !refAllowed)
    return false;
  return true;
}

export function middleware(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/api/photo/")) {
    if (!photoAllowed(req))
      return new NextResponse("Forbidden", {
        status: 403,
        headers: {"x-robots-tag": "noindex, noimageindex, noai, noimageai"},
      });
    return NextResponse.next();
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://static.wixstatic.com https://*.public.blob.vercel-storage.com",
    "font-src 'self' data:",
    "connect-src 'self' https://*.public.blob.vercel-storage.com",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);
  const res = NextResponse.next({request: {headers: requestHeaders}});
  res.headers.set("content-security-policy", csp);
  return res;
}

export const config = {
  matcher: [
    "/api/photo/:path*",
    // Pages only: static assets and API JSON need no CSP, and
    // prefetches are excluded so a prefetched nonce is never reused
    // for the real navigation.
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
      missing: [
        {type: "header", key: "next-router-prefetch"},
        {type: "header", key: "purpose", value: "prefetch"},
      ],
    },
  ],
};

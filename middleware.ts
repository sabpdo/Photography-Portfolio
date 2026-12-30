import {NextResponse, type NextRequest} from "next/server";

// Edge guard for the photo proxy. The route handler already refuses
// hotlinks and AI/image-scraper crawlers, but its responses are
// CDN-cached (s-maxage), and a cache HIT never reaches the handler —
// so a warmed photo was served to GPTBot/hotlink referers with 200.
// Middleware runs before the cache lookup, so the same checks here
// keep the 403s real while legit same-site/sabrina-do loads still
// get the fast cached copy. Keep in sync with guard() in
// app/api/photo/[id]/route.ts.
const BLOCKED_UA =
  /gptbot|chatgpt-user|claudebot|anthropic-ai|ccbot|google-extended|applebot-extended|meta-externalagent|bytespider|amazonbot|cohere-ai|diffbot|imagesiftbot|omgilibot|perplexitybot|ai2bot|timpibot|youbot/i;

export function middleware(req: NextRequest) {
  const ua = req.headers.get("user-agent") || "";
  let allowed = !BLOCKED_UA.test(ua);
  let refAllowed = false;
  const referer = req.headers.get("referer");
  if (allowed && referer) {
    try {
      const refHost = new URL(referer).host;
      refAllowed =
        refHost === req.nextUrl.host ||
        refHost === "sabrina-photography.vercel.app" ||
        // Sabrina's own personal site embeds these capped copies.
        refHost === "sabrina-do.vercel.app";
      if (!refAllowed) allowed = false;
    } catch {
      allowed = false;
    }
  }
  // vercel.app subdomains are cross-site to each other, so an
  // allowlisted referer must win over the cross-site check.
  if (allowed && req.headers.get("sec-fetch-site") === "cross-site" && !refAllowed)
    allowed = false;
  if (!allowed)
    return new NextResponse("Forbidden", {
      status: 403,
      headers: {"x-robots-tag": "noindex, noimageindex, noai, noimageai"},
    });
  return NextResponse.next();
}

export const config = {matcher: "/api/photo/:path*"};

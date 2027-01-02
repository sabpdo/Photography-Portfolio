// Anti-scraping layer for public reads (Dec 29, 2026).
//
// Public payloads (SSR HTML + /api/content) never carry the original
// Wix/Blob URLs anymore: every photo is rewritten to this site's own
// /api/photo/<id> proxy, which caps the served width, refuses hotlinks
// and known AI/image-scraper crawlers, and sends noimageindex/noai
// headers. Admin reads (getContent(true)) are untouched, so Sabrina
// still sees and downloads originals there.
//
// This is deterrence, not DRM: anything a browser can display can be
// screenshotted or fetched by a determined scraper spoofing headers.
// What it removes is the easy bulk path — one JSON file listing every
// original-resolution URL on a public CDN.
type AnyContent = {
  photos?: Array<{id: string; url: string} & Record<string, unknown>>;
  profile?: Record<string, unknown> & {
    aboutImageUrl?: string;
    profileImageUrl?: string;
  };
} & Record<string, unknown>;

export function protectPublicContent<T extends AnyContent>(content: T): T {
  if (!content || typeof content !== "object") return content;
  const photos = Array.isArray(content.photos)
    ? content.photos.map((p) => ({
        ...p,
        url: `/api/photo/${encodeURIComponent(p.id)}`,
      }))
    : content.photos;
  let profile = content.profile;
  if (profile && typeof profile === "object") {
    profile = {...profile};
    // About/profile images may be a picked photo, an upload, or an
    // embedded data URI (which otherwise ships the whole headshot
    // inline in every public payload). Route all of them through the
    // same proxy; the route resolves the real source server-side.
    if (profile.aboutImageUrl) profile.aboutImageUrl = "/api/photo/__about";
    if (profile.profileImageUrl)
      profile.profileImageUrl = "/api/photo/__profile";
    // Email is assembled client-side from split parts on the
    // contact/prints pages; it never ships in a public payload
    // for scrapers to harvest.
    delete profile.email;
  }
  return {...content, photos, profile};
}

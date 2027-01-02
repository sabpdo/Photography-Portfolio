// Public-copy width rules for the /api/photo proxy.
//
// The cap is unconditional: a Wix source URL is rewritten into a
// canonical capped transform whether or not it already carried one
// (the old code only replaced an existing w_/h_ pair, so a bare
// /media/<file> original would have been proxied at full size).
// The route additionally verifies the served bytes with sharp, so
// even an upstream that ignores the transform cannot widen a copy.
export const MAX_PHOTO_WIDTH = 1600;
export const PHOTO_WIDTHS = [48, 200, 256, 400, 560, 640, 800, 960,
  1000, 1100, 1200, 1280, 1400, 1600];

export function snapPhotoWidth(raw: string | null,
  maxWidth = MAX_PHOTO_WIDTH): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return Math.min(1400, maxWidth);
  const capped = Math.min(maxWidth, Math.round(n));
  return PHOTO_WIDTHS.find((w) => w >= capped) ?? maxWidth;
}

/** Canonical capped Wix CDN URL, or null for a non-Wix-media URL. */
export function cappedWixUrl(source: string, width: number): string | null {
  let url: URL;
  try {
    url = new URL(source);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.host !== "static.wixstatic.com")
    return null;
  // /media/<file>[/v1/.../<file>] — rebuild from the media id so any
  // stored transform (or none, or a fill/crop variant) is replaced
  // by exactly the capped fit transform. fit + w=h=width bounds
  // both dimensions; Wix does not enlarge smaller originals.
  const m = url.pathname.match(/^\/media\/([^/]+)(?:\/.*)?$/);
  if (!m) return null;
  const file = m[1];
  const w = Math.max(1, Math.min(MAX_PHOTO_WIDTH, Math.round(width)));
  return `https://static.wixstatic.com/media/${file}` +
    `/v1/fit/w_${w},h_${w},q_82,enc_avif,quality_auto/${file}`;
}

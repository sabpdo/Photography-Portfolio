# Sabrina Do Photography

**A landscape and wildlife photography portfolio, organized as chapters**

[![Live site](https://img.shields.io/badge/Live-sabrina--photography.vercel.app-black?style=for-the-badge&logo=vercel)](https://sabrina-photography.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![Neon](https://img.shields.io/badge/Neon-Postgres-green?style=for-the-badge&logo=postgresql)](https://neon.tech/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)

![Sabrina Do Photography](https://sabrina-photography.vercel.app/og-photo)

---

## Overview

I'm Sabrina, a landscape and wildlife photographer; I also shoot portraits, street, and still life. This site is where those photos live: chapters presented full-screen on a near-black ground, with a spinning chapter ring, an About section, selected works, and print/licensing inquiries.

Behind the public gallery is a private admin for importing, arranging, cropping, and captioning photos, so the portfolio can be maintained from the browser without touching code. Edited photos can also be published here directly from [Darkroom](https://photo-darkroom.vercel.app), my browser photo editor.

Live at [sabrina-photography.vercel.app](https://sabrina-photography.vercel.app).

## Public Gallery

- **Showcase**: scrolling moves through chapter titles while the cover photo crossfades behind them; clicking a title opens the chapter.
- **Chapter ring**: chapter covers ride a spinning circle — drag to spin, tap the center to open. Keyboard: arrow keys spin the ring, Enter opens the chapter.
- **Chapter view**: Single (one photo at a time, swipe/arrow keys, pinch and wheel zoom, share and order-a-print actions in the caption bar) and Grid (the whole chapter at once). The caption ground is tinted by the current photo's dominant color.
- **Chapter pages**: each chapter also has its own page at `/chapter/<slug>` listing that chapter's photographs with captions; "View larger" opens the photo in the gallery.
- **Deep links**: `#/chapter/<slug>`, `#/chapter/<slug>/photo/<id>`, `?view=grid`, and `#/selected/photo/<id>`, with Back/Forward support. Older name-based links still resolve and are canonicalized to the slug.
- **Selected works**: only photos marked as favorites in admin; the section is absent when none are marked.
- **About**: bio, portrait, and contact/Instagram links, all editable in admin.
- **Prints and licensing** (`/prints`): arriving from a photo's "Order a print" button carries that exact photo's id, so the inquiry names the precise photograph. **Contact** (`/contact`) is a general message form. Both store inquiries in Neon for the admin inbox, with a mailto fallback on the contact page.
- **Honest metadata**: titles, locations, dates, camera, EXIF, and alt text are shown only when present in the data. Missing or generic titles render nothing publicly and are flagged in admin instead of being invented.

The home page intentionally has no competition-entries, chapters-index, or places section; chapter browsing is the showcase and ring.

## Photo Protection

Public pages never reference original files. Every photo is served through `/api/photo/<id>`, which:

- caps the widest copy at 1600px (admin can lower it to 1200px and/or enable a small watermark; both default to off/1600). Wix copies stream from a canonical capped transform; Blob/data copies are always re-encoded server-side so EXIF/GPS never rides along,
- refuses hotlinks from other sites (Sabrina's personal site is allowlisted) and known AI/image-scraper crawlers, at the edge and in the route,
- sends `noindex, noimageindex, noai, noimageai` on photo responses while pages stay indexable,
- 404s hidden, pooled, and deleted photos, and revalidates on every request so hiding a photo stops its URL serving it,
- resizes and strips EXIF from embedded profile/about images the same way.

This is deterrence, not DRM: anything a browser can display can be screenshotted. It removes the easy bulk path of harvesting original-resolution URLs.

## Admin

- **Login**: single password plus optional TOTP MFA (`ADMIN_TOTP_SECRET`, generate with `npm run totp:secret`; a malformed secret fails closed rather than silently disabling MFA). Login attempts are counted atomically before the password check — 5 per IP and 60 globally per 15 minutes, fail-closed if the limiter is down; a valid authenticator code bypasses the global cap. Server-side session row in Neon behind a signed HttpOnly cookie; sessions restore on reload, idle out after 12h, and **Log out** revokes immediately.
- **Import with preview**: uploads are previewed and shrunk in the browser before they land, with metadata checks flagging missing titles or locations.
- **Arrange**: drag multi-select between sections or into the private pool, rearrange mode with undo, copy/paste duplicates, batch rename from a pattern, duplicate finder (review-only).
- **Crop**: per-photo focal-point crop plus a per-section cover crop; both are non-destructive and the cover crop drives the showcase, ring, and chapter transition.
- **Visibility**: hidden photos, hidden sections, and the private unassigned pool (`section_id IS NULL`) never reach the public site, API, Selected works, or chapter pages. Deleting a section moves its photos to the pool. Deleting every section stays deleted — the seed portfolio does not resurrect.
- **Delete**: removing a photo queues its Vercel Blob original for permanent deletion after a 15-minute undo grace period, once nothing else references it. Wix originals are not deleted.
- **About/profile editor**: bio, portrait, background image and crops, contact details, and the public-copy settings (width cap, watermark).
- **Messages inbox**: contact, print, and licensing inquiries, with the exact photo id when the inquiry came from a photo.
- **Command palette**: Cmd/Ctrl+K for quick admin actions.
- **Mutations** are payload-validated and run in a single Postgres transaction.

## Tech Stack

- **Framework**: Next.js 15 (App Router), React 19, TypeScript
- **UI**: hand-written CSS, GSAP + Lenis for scroll motion (reduced-motion respected)
- **Database**: Neon Postgres — sections, photos, settings, inquiries, rate limits, admin sessions, pending Blob deletions. Seeded once on a fresh database.
- **Storage**: Vercel Blob for uploaded originals (admin-only access; public copies go through the proxy)
- **Hosting**: Vercel

## Getting Started

```bash
git clone https://github.com/sabpdo/Photography-Portfolio.git
cd Photography-Portfolio
npm install
npm run dev
```

The site runs at `http://localhost:3000`. Without environment variables the gallery shows the seed chapters (empty — seed photo URLs are not shipped in this public repo, since originals would bypass the 1600px proxy; production content lives in Neon). Login, uploads, edits, and inquiries need the services below.

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `ADMIN_PASSWORD` | Single-admin login password | For admin |
| `ADMIN_SESSION_SECRET` | Separate session-signing secret (falls back to `ADMIN_PASSWORD`) | Recommended |
| `ADMIN_TOTP_SECRET` | Base32 TOTP secret enabling authenticator MFA (`npm run totp:secret`); malformed values fail login closed | Optional |
| `CONTACT_EMAIL` | Public contact address shown (scrambled) on contact/prints; the admin profile email overrides it. Kept out of source | For contact links |
| `INQUIRY_NOTIFY_WEBHOOK_URL` | Optional https webhook POSTed on each new inquiry | Optional |
| `INQUIRY_NOTIFY_WEBHOOK_SECRET` | HMAC secret signing webhook deliveries; required for the webhook to fire | With webhook |
| `DATABASE_URL` | Neon Postgres connection string (`POSTGRES_URL` also accepted) | For edits, sessions, inquiries |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob store token for uploads and original deletion | For uploads |

Set these in Vercel under Project Settings, Environment Variables (Production), then redeploy. Never commit real values to the repo.

## Project Structure

```
Photography-Portfolio/
├── app/
│   ├── page.tsx              # Home (SSR initial content, JSON-LD)
│   ├── HomeClient.tsx        # Showcase, ring, chapter view, lightbox
│   ├── SiteChrome.tsx        # Shared header/footer
│   ├── chapter/[slug]/       # Per-chapter page
│   ├── prints/               # Print + licensing inquiries
│   ├── contact/              # Contact form
│   ├── admin/                # Private admin (+ section preview)
│   ├── api/
│   │   ├── photo/[id]/       # Protected public photo proxy
│   │   ├── content/          # Public portfolio payload (proxied URLs)
│   │   ├── inquiry/          # Contact/print/licensing submissions
│   │   └── admin/            # Login, logout, content, inquiries, upload
│   ├── book.css              # Public gallery styles
│   └── globals.css           # Admin + contact/prints styles
├── lib/
│   ├── content.ts            # Content queries/mutations, validation
│   ├── store.ts              # Neon layer, transactions, Blob purge
│   ├── auth.ts               # Admin sessions (revocable)
│   ├── rate-limit.ts         # Persistent per-IP limits
│   ├── protected-content.ts  # Rewrites public URLs to the proxy
│   ├── chapter-route.ts      # Chapter slug/hash routing
│   ├── pool.ts               # Private pool + crop rules
│   ├── profile.ts            # About/profile model
│   ├── metadata.ts           # Title/location hygiene
│   └── seed.json             # Seed chapter/photo metadata (no URLs)
└── middleware.ts             # Edge guard for the photo proxy
```

## Development

```bash
npm run dev        # development server
npm run build      # production build
npm start          # production server
npm run typecheck  # TypeScript check
npm test           # Unit tests (proxy caps, TOTP, webhook, content)
npm run test:visual # 320/390px layout checks + screenshots (needs a
                    # running server: BASE_URL=http://localhost:3000)
```

## Deployment

Deployed on Vercel from this repo (`sabpdo/Photography-Portfolio`); pushes to `main` auto-deploy. The environment variables above must be set in Production for the admin, inquiries, uploads, and contact links.

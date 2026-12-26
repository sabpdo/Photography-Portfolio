# Sabrina Do Photography
Next.js + React + TypeScript + Three.js. Minimalist clean cream editorial gallery (#FAF6EF), elegant serif display, thin rules, small-caps labels, photos as matted gallery prints. Subtle Three.js warm dust motes with slow parallax drift. Vertical chapters with horizontal print streams, lightbox, index grid, reduced-motion fallback.
Seed: OG Wix hero image + 27 photos from her Wrapped/Instagram set (Wix site is JS-heavy; only HOME hero was exposed to text fetch — replace via /admin uploads).
## Admin setup (Vercel env vars, Production, then redeploy)
- ADMIN_PASSWORD — single-admin login password (signed HttpOnly cookie)
- DATABASE_URL — Neon Postgres (tables sabrina_photo_sections/photos, seeded on first read)
- BLOB_READ_WRITE_TOKEN — from Vercel Storage → Blob store connected to project
Without these: public site works from seed; login/upload/edits return setup instructions (no fake persistence).

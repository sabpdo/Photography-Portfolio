# Sabrina Do Photography
Next.js + React + TypeScript + Three.js. Minimalist clean cream editorial gallery (#FAF6EF), elegant serif display, thin rules, small-caps labels, photos as matted gallery prints. Subtle Three.js warm dust motes with slow parallax drift. Vertical chapters with horizontal print streams or grid view, deep-linkable
chapters/photos (#/chapter/<id>, #/chapter/<id>/photo/<id>, ?view=grid) with
Back/Forward support, selected-favorites strip (admin favorites, else each
chapter's first photo), pinch/double-tap/wheel-zoom lightbox with filmstrip,
chapter subtitles editable in admin, About portrait from the SoCal chapter,
and a contact form + print inquiries (photo + size, no payment) stored in
Neon (sabrina_photo_inquiries) with an admin Messages inbox and mailto
fallback. Reduced-motion fallback throughout.
Seed: ONLY her OG Wix photos — 125 photos, 11 sections (Belize, Japan, France, Italy, Peru, Machu Picchu, Hawaii, Jamaica, Florida, SoCal, Miscellaneous), scraped Dec 26 2026 with titles. Layout mimics her screenshots: Corso serif list over full-bleed photo, Theo Nolan white scatter + huge type + ring, Aejeong cream Lets-talk contact.
## Admin setup (Vercel env vars, Production, then redeploy)
- ADMIN_PASSWORD — single-admin login password (signed HttpOnly cookie)
- DATABASE_URL — Neon Postgres (tables sabrina_photo_sections/photos, seeded on first read)
- BLOB_READ_WRITE_TOKEN — from Vercel Storage → Blob store connected to project
Without these: public site works from seed; login/upload/edits return setup instructions (no fake persistence).
## Private pool (admin)
Photos with `section_id IS NULL` are unassigned: stored in the admin
**Private pool**, excluded from the public site/API/Selected strip.
In Rearrange, drag a photo onto a section or the pool in the list to move
it between lists (drag within a list reorders, pool included); Copy +
Paste (buttons or Ctrl/⌘+C / Ctrl/⌘+V) duplicates photos into a section or
the pool; uploads while viewing the pool stay private; deleting a section
moves its photos to the pool instead of deleting them.

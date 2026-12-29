# Sabrina Do Photography

**A landscape and wildlife photography portfolio, organized as chapters**

[![Live site](https://img.shields.io/badge/Live-sabrina--photography.vercel.app-black?style=for-the-badge&logo=vercel)](https://sabrina-photography.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![Neon](https://img.shields.io/badge/Neon-Postgres-green?style=for-the-badge&logo=postgresql)](https://neon.tech/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)

![Sabrina Do Photography](https://sabrina-photography.vercel.app/opengraph-image?v=2)

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Project Structure](#project-structure)
- [Development](#development)
- [Deployment](#deployment)
- [How It Works](#how-it-works)

---

## Overview

I've been photographing for as long as I can remember, and I specialize in landscape photography. This site is where those photos live: full-screen chapters of travel, landscape, and wildlife work, presented as matted gallery prints on a cream editorial ground with serif display type and thin rules.

Chapters include Belize, Japan, France, Italy, Peru, Machu Picchu, Hawaii, Jamaica, Florida, and SoCal. Behind the public gallery is a private admin for importing, arranging, cropping, and captioning photos, so the portfolio can be maintained from the browser without touching code.

Live at [sabrina-photography.vercel.app](https://sabrina-photography.vercel.app). Edited photos can also be published here directly from [Darkroom](https://sabrina-lightroom.vercel.app), my browser photo editor.

### Key Capabilities

- **Chapter galleries**: each place is a chapter that opens full screen, with a spinning chapter wheel to move between them
- **Single and Grid views**: read a chapter one print at a time, or see it all at once in uncropped columns
- **Lightbox**: pinch, double-tap, and wheel zoom with a filmstrip and honest captions
- **Private admin**: import previews, drag multi-select, crop and sort, hidden sections, and an About/profile editor
- **Print inquiries**: visitors can ask about a print (photo and size) through a contact form stored in the database

---

## Features

### Public Gallery

- **Full-screen opening**: the home showcase settles one chapter at a time with a morphing serif chapter title and a progress hairline; scrolling is never trapped at either end
- **Chapter wheel**: a spinning circle of chapters for moving around the portfolio
- **Single view**: one matted print at a time with a caption row and a bottom filmstrip (click or arrow keys to jump)
- **Grid view**: many uncropped photos at once in natural shapes; click one to see it single
- **Deep links**: chapters and photos are linkable (`#/chapter/<id>`, `#/chapter/<id>/photo/<id>`, `?view=grid`) with Back/Forward support
- **Selected strip**: favorite photos up front (admin favorites, or each chapter's first photo)
- **Lightbox**: swipe navigation, pinch/double-tap/wheel zoom, and caption plus chapter, location, date, and camera when present in the data — missing fields are omitted, never invented
- **Blur-up loading**: images fade in from a tiny blurred copy of the same photo, no spinners
- **About**: portrait, a stylized SVG chapter map drawn from chapter locations (no external map service), and a chapter timeline
- **Contact and print inquiries**: a form for messages and print requests (photo + size, no payment), stored in Neon with a mailto fallback
- **Atmosphere**: subtle Three.js warm dust motes with slow parallax drift, and a reduced-motion fallback throughout

### Admin

- **Import with preview**: uploads are previewed before they land, with metadata checks flagging missing titles or locations
- **Drag multi-select**: select many photos at once and drag them between sections, or into the private pool
- **Crop and sort**: per-photo focal-point crop editor (drag to reposition, zoom, aspect choices) and view sorting by title, location, or date
- **Rearrange**: drag to reorder within a list or move between lists; copy and paste (buttons or Ctrl/Cmd+C and Ctrl/Cmd+V) duplicates photos
- **Hide sections**: a chapter can be hidden from the public site without deleting it
- **Private pool**: unassigned photos (`section_id IS NULL`) live in the admin only, excluded from the public site, API, and Selected strip; deleting a section moves its photos to the pool instead of deleting them
- **About and profile editor**: edit the About text, profile photo, and background image and crop from the admin
- **Messages inbox**: contact and print inquiries land in an admin inbox
- **Command palette**: Cmd/Ctrl+K for quick admin actions
- **Batch rename**: rename from a pattern (`{n}`, `{n:02}`, `{chapter}`, `{caption}`, `{location}`) with preview
- **Duplicate finder**: finds the same image file, then matching caption/location — review-only, never auto-deletes

---

## Tech Stack

### Frontend

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **UI**: React 19, hand-written CSS, GSAP for animation, Lenis for smooth scrolling
- **3D**: Three.js for the ambient dust-mote layer

### Backend and Services

- **Database**: Neon Postgres (`sabrina_photo_sections`, `sabrina_photo_photos`, `sabrina_photo_inquiries`), seeded on first read
- **Storage**: Vercel Blob for uploaded photos
- **Authentication**: single-admin login, signed HttpOnly cookie
- **Hosting**: Vercel

---

## Prerequisites

- **Node.js**: v18 or higher
- **npm**: package manager
- **Neon account**: for the database (optional locally — the public site runs from seed data without it)
- **Vercel Blob store**: for admin uploads (optional locally)

---

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/sabpdo/sabrina-photography.git
cd sabrina-photography
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up Environment Variables

Create a `.env.local` file (see [Environment Variables](#environment-variables)). Without them, the public site works from seed data; login, upload, and edits return setup instructions instead of pretending to persist.

### 4. Run the Development Server

```bash
npm run dev
```

The site will be available at `http://localhost:3000`.

---

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `ADMIN_PASSWORD` | Single-admin login password (signed HttpOnly cookie) | For admin |
| `DATABASE_URL` | Neon Postgres connection string (tables seeded on first read) | For edits and inquiries |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob store token for photo uploads | For uploads |

Set these in Vercel under Project Settings, Environment Variables (Production), then redeploy. Never commit real values to the repo.

---

## Project Structure

```
sabrina-photography/
├── app/
│   ├── page.tsx            # Server entry, initial content
│   ├── HomeClient.tsx      # Gallery: showcase, wheel, Single/Grid, lightbox
│   ├── SiteChrome.tsx      # Header and site frame
│   ├── admin/              # Private admin (import, arrange, crop, profile)
│   ├── api/                # Content, upload, auth, and inquiry routes
│   ├── contact/            # Contact page
│   ├── opengraph-image.tsx # Social preview image
│   └── globals.css         # Site styles
├── lib/
│   ├── store.ts            # Neon data layer and seeding
│   ├── seed.json           # Seed chapters and photos
│   ├── pool.ts             # Private pool and crop types
│   ├── profile.ts          # About/profile content model
│   ├── metadata.ts         # Title/location completeness checks
│   ├── chapter-route.ts    # Deep-link routing for chapters and photos
│   └── auth.ts             # Admin session handling
└── public/                 # Static assets
```

---

## Development

```bash
npm run dev        # development server
npm run build      # production build
npm start          # production server
npm run typecheck  # TypeScript check
```

---

## Deployment

Deployed on Vercel from this repo (`sabpdo/sabrina-photography`). Pushes to `main` auto-deploy. The admin needs the three environment variables above set in Production; without them the public gallery still serves from seed data.

---

## How It Works

### Chapters, Two Ways

A chapter is a place, and it can be read two ways. Single view treats each photo as a matted print with a caption and a filmstrip for jumping around. Grid view drops the matting and shows the whole chapter uncropped in columns. The view choice survives navigation, and both views are deep-linkable.

### The Private Pool

New and unassigned photos never appear in public by accident. Anything without a section sits in the admin's private pool, invisible to the public site and API, until it is deliberately dragged into a chapter. Deleting a chapter sends its photos back to the pool rather than destroying them.

### Honest Metadata

Captions, locations, dates, and camera details are shown only when they exist in the data. The admin flags photos that still need a title or location, but the public site never fills gaps with invented text.

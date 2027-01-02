import type { MetadataRoute } from "next";

// PWA / home-screen identity. Icons are the lens-ring landscape served
// by the app/icon-*.png routes (embedded in lib/brand-assets.ts).
// The ?v=2 query busts the year-long immutable cache the old stark
// viewfinder icon was served with.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Sabrina Do Photography",
    short_name: "SD Photography",
    description:
      "Landscape and wildlife photography by Sabrina Do, with portraits, street, and still life.",
    lang: "en",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAF6EF",
    theme_color: "#FAF6EF",
    categories: ["photo"],
    icons: [
      {
        src: "/icon-192.png?v=2",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png?v=2",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable-512.png?v=2",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon.svg?v=2",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}

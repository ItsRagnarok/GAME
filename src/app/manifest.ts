import type { MetadataRoute } from "next";

// Fulger se poate instala pe telefon („Adaugă pe ecranul principal”).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Fulger",
    short_name: "Fulger",
    start_url: "/fulger",
    scope: "/",
    display: "standalone",
    background_color: "#0E0E0D",
    theme_color: "#0E0E0D",
    lang: "ro",
    id: "/fulger",
    description: "Chat rapid.",
    orientation: "portrait",
    icons: [
      { src: "/fulger-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/fulger-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/fulger-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/fulger.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}

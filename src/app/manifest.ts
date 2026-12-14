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
    icons: [
      { src: "/fulger.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/fulger.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}

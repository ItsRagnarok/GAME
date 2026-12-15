import { readFileSync } from "node:fs";
import type { NextConfig } from "next";

// Versiunea lui Fulger (ex. 0.1.8) stă în package.json; o mărim la fiecare actualizare.
const version: string = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version;

const nextConfig: NextConfig = {
  // Versiunea (v0.1.8) și commit-ul scurt, afișate în Setări; commit-ul declanșează și reîncărcarea automată.
  env: {
    NEXT_PUBLIC_FULGER_VER: version,
    NEXT_PUBLIC_FULGER_VERSIUNE: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

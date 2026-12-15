import { readFileSync } from "node:fs";
import type { NextConfig } from "next";

// Două versiuni, în package.json, urcate la fiecare actualizare (scripts/urca.mjs):
// „version” = aplicația (aceeași pe web, Android și iPhone), „fulgerModel” = modelul Fulger.
const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const version: string = pkg.version;
const model: string = pkg.fulgerModel;

const nextConfig: NextConfig = {
  // Versiunea (v0.1.8) și commit-ul scurt, afișate în Setări; commit-ul declanșează și reîncărcarea automată.
  env: {
    NEXT_PUBLIC_FULGER_VER: version,
    NEXT_PUBLIC_FULGER_MODEL: model,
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

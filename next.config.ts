import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Versiunea site-ului (commit-ul scurt), afișată în Setări.
  env: { NEXT_PUBLIC_FULGER_VERSIUNE: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7) },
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

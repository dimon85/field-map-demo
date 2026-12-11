import type { NextConfig } from "next";

// GitHub Pages serves the site from /<repo-name>/.
const basePath = "/field-map-demo";

const nextConfig: NextConfig = {
  // Static HTML export: GitHub Pages has no Node server.
  output: "export",
  basePath,
  // Client code needs the base path for files in public/ (e.g. the MapLibre worker).
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  images: { unoptimized: true },
  // cacheComponents and partialPrefetching are not supported with static export.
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

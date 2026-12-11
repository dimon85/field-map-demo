import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static HTML export: GitHub Pages has no Node server.
  output: "export",
  // GitHub Pages serves the site from /<repo-name>/.
  basePath: "/field-map-demo",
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

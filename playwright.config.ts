import { defineConfig } from "@playwright/test";

// e2e runs against the production static export, the same files GitHub Pages serves.
export default defineConfig({
  testDir: "e2e",
  use: {
    baseURL: "http://localhost:4173/field-map-demo/",
    viewport: { width: 1280, height: 800 },
    // MapLibre needs WebGL; SwiftShader provides it in headless Chromium.
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
  },
  webServer: {
    command: "node scripts/serve-out.mjs 4173",
    url: "http://localhost:4173/field-map-demo/",
    reuseExistingServer: !process.env.CI,
  },
});

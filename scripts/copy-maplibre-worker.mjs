#!/usr/bin/env node
// MapLibre 6 loads its web worker from a URL next to its own module. Bundlers move the
// module, so the worker is served from public/ instead. Copied (not committed) so it
// always matches the installed maplibre-gl version.

import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("maplibre-gl/package.json"));
mkdirSync("public", { recursive: true });
copyFileSync(join(dist, "dist", "maplibre-gl-worker.mjs"), join("public", "maplibre-gl-worker.mjs"));

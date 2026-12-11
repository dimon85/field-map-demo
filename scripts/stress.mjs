#!/usr/bin/env node
// Load test: adds test fields 1000 at a time and times the app at each size.
// Usage: pnpm build && node scripts/stress.mjs [max]   (writes docs/stress.md)

import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import { chromium } from "@playwright/test";

const MAX = Number(process.argv[2] ?? 10_000);
const CHECKPOINTS = [1_000, 2_000, 5_000, 10_000, 20_000].filter((n) => n <= MAX);
const URL = "http://localhost:4174/field-map-demo/";
const KEY = "field-map-demo/fields";
// A shape over the demo field South-1: validation must compare it with every field.
const OVERLAPPING = {
  type: "Polygon",
  coordinates: [[[32.005, 48.301], [32.009, 48.301], [32.009, 48.304], [32.005, 48.304], [32.005, 48.301]]],
};

const server = spawn("node", ["scripts/serve-out.mjs", "4174"], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 500));
const browser = await chromium.launch({ args: ["--enable-precise-memory-info"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

const fieldCount = () => page.evaluate(() => window.__fieldsStore.getState().fields.length);
const storageFull = () => page.evaluate(() => window.__fieldsStore.getState().storageFull);
async function waitReady() {
  await page.waitForFunction(() => window.__fieldMap && window.__fieldsStore?.getState().hydrated, null, {
    timeout: 120_000,
  });
}

/** Clicks "+1000 test fields" and times the click handler, the next paint and the map source. */
function addBatch() {
  return page.evaluate(async () => {
    const button = [...document.querySelectorAll("button")].find((b) => /test fields/.test(b.textContent));
    const map = window.__fieldMap;
    const sourceReady = new Promise((resolve) => {
      const onData = (e) => {
        if (e.sourceId === "fields" && map.isSourceLoaded("fields")) {
          map.off("sourcedata", onData);
          resolve(performance.now());
        }
      };
      map.on("sourcedata", onData);
    });
    const t0 = performance.now();
    button.click();
    const handler = performance.now() - t0;
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
    const paint = performance.now() - t0;
    const map_ = (await sourceReady) - t0;
    return { handler, paint, map: map_ };
  });
}

/** Store update cost: a hover changes UI state only, but persist re-serialises on every update. */
function hoverCost() {
  return page.evaluate(() => {
    const store = window.__fieldsStore;
    const ids = store.getState().fields.slice(0, 20).map((f) => f.id);
    const t0 = performance.now();
    for (const id of ids) store.getState().hover(id);
    store.getState().hover(null);
    return (performance.now() - t0) / (ids.length + 1);
  });
}

/** Real hover: a mouseover on a table row until the next paint, averaged over 10 rows. */
function hoverPaint() {
  return page.evaluate(async () => {
    const rows = [...document.querySelectorAll("tbody tr")].slice(0, 10);
    let total = 0;
    for (const row of rows) {
      const t0 = performance.now();
      row.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
      total += performance.now() - t0;
    }
    return total / rows.length;
  });
}

function validationCost(shape) {
  return page.evaluate((geometry) => {
    const store = window.__fieldsStore;
    store.getState().startDrawing();
    const t0 = performance.now();
    store.getState().finishDrawing(geometry);
    const ms = performance.now() - t0;
    store.getState().cancelDrawing();
    return ms;
  }, shape);
}

const sample = () =>
  page.evaluate((key) => ({
    storageMb: (localStorage.getItem(key)?.length ?? 0) / 1e6,
    heapMb: performance.memory ? performance.memory.usedJSHeapSize / 1e6 : null,
    rows: document.querySelectorAll("tbody tr").length,
  }), KEY);

await page.goto(URL);
await page.evaluate(() => localStorage.clear());
await page.reload();
await waitReady();

const rows = [];
let batch = null;
let fullAt = null;
for (const target of CHECKPOINTS) {
  while ((await fieldCount()) < target) {
    batch = await addBatch();
    if (errors.length) break;
    if (fullAt == null && (await storageFull())) fullAt = await fieldCount();
  }
  if (errors.length) break;
  // Once storage is full, a reload would drop the unsaved fields: skip it.
  let reload = null;
  if (fullAt == null) {
    const count = await fieldCount();
    const t0 = Date.now();
    await page.reload();
    await waitReady();
    // The table is virtualised: wait for the summary, not for a row per field.
    await page.getByText(`${count} of ${count} fields`).waitFor({ timeout: 120_000 });
    reload = Date.now() - t0;
  }
  const row = {
    fields: await fieldCount(),
    ...batch,
    hover: await hoverCost(),
    hoverPaint: await hoverPaint(),
    validate: await validationCost(OVERLAPPING),
    reload,
    warning: await page.getByRole("alert").filter({ hasText: "Too many fields" }).isVisible(),
    ...(await sample()),
  };
  rows.push(row);
  console.log(JSON.stringify(row));
}

await browser.close();
server.kill();

const f0 = (n) => (n == null ? "–" : Math.round(n).toLocaleString("en-US"));
const f1 = (n) => (n == null ? "–" : n.toFixed(1));
const table = rows
  .map(
    (r) =>
      `| ${f0(r.fields)} | ${f0(r.handler)} | ${f0(r.paint)} | ${f0(r.map)} | ${f1(r.hover)} | ${f0(r.hoverPaint)} | ${f0(r.validate)} | ${f0(r.reload)} | ${f1(r.storageMb)} | ${f0(r.heapMb)} | ${f0(r.rows)} |`,
  )
  .join("\n");

writeFileSync(
  "docs/stress.md",
  `# Load test

Generated by \`node scripts/stress.mjs\` on ${new Date().toISOString().slice(0, 10)}. Do not edit by hand.
Production build, headless Chromium, ${cpus()[0].model}, ${Math.round(totalmem() / 2 ** 30)} GB RAM.

Each step adds test fields with the "+1000 test fields" button, then measures:

- **Add 1000:** the button's click handler (generate, store update, storage write, React render), the next paint, and MapLibre's source update.
- **Store update:** one UI-only update (hover), averaged over 21.
- **Hover a row:** mouse over a table row until the next paint, averaged over 10.
- **Validate:** checking one new shape against every field (drawing or editing a boundary).
- **Reload:** page reload until the table shows every field; skipped once storage is full, because a reload would drop the unsaved fields.

| Fields | Add 1000: handler, ms | to paint, ms | map source, ms | Store update, ms | Hover a row, ms | Validate, ms | Reload, ms | Storage, MB | JS heap, MB | Table rows |
|---|---|---|---|---|---|---|---|---|---|---|
${table}
${fullAt == null ? "" : `\n**localStorage full from ${f0(fullAt)} fields:** the app keeps working in memory and shows the warning (${rows.at(-1)?.warning ? "seen" : "not seen"} at the last step).\n`}${errors.length ? `\n**Stopped on an error:** ${errors[0]}\n` : ""}`,
);
console.log(`docs/stress.md: ${rows.length} checkpoints${errors.length ? `, error: ${errors[0]}` : ""}`);

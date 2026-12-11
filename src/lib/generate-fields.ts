import bbox from "@turf/bbox";
import { CROPS, type Field, type FieldPolygon } from "./field";

// A grid south of the demo fields: 40 plots per row, about 300 x 300 m each.
const COLUMNS = 40;
const CELL_LNG = 0.0045;
const CELL_LAT = 0.003;
const ORIGIN = { west: 31.98, north: 48.295 };
export const PLOT_NAME = /^Plot (\d+)$/;

/** Small seeded random generator, so every run produces the same plots and measurements compare. */
function seededRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function rect(west: number, south: number, east: number, north: number): FieldPolygon {
  return {
    type: "Polygon",
    coordinates: [
      [
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south],
      ],
    ],
  };
}

type Box = [number, number, number, number];
const boxesOverlap = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * Test plots for load testing. Continues the grid after the plots already there, skips any cell
 * that would touch an existing field (bounding boxes, so no expensive geometry), and never
 * reuses a name.
 */
export function generateFields(count: number, existing: Field[]): Field[] {
  const taken = existing.map((f) => bbox(f.geometry) as Box);
  const names = new Set(existing.map((f) => f.name));
  let cell = Math.max(0, ...existing.map((f) => Number(PLOT_NAME.exec(f.name)?.[1] ?? 0)));
  const random = seededRandom(cell + 1);
  const plots: Field[] = [];

  while (plots.length < count) {
    const col = cell % COLUMNS;
    const row = Math.floor(cell / COLUMNS);
    cell += 1;
    const name = `Plot ${cell}`;
    // Plots fill 70–95% of their cell, so they differ in size and never touch each other.
    const west = ORIGIN.west + col * CELL_LNG;
    const north = ORIGIN.north - row * CELL_LAT;
    const east = west + CELL_LNG * (0.7 + 0.25 * random());
    const south = north - CELL_LAT * (0.7 + 0.25 * random());
    const box: Box = [west, south, east, north];
    if (names.has(name) || taken.some((t) => boxesOverlap(t, box))) continue;
    plots.push({
      id: crypto.randomUUID(),
      name,
      crop: CROPS[Math.floor(random() * CROPS.length)],
      geometry: rect(west, south, east, north),
    });
  }
  return plots;
}

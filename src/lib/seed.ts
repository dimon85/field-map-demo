import type { Field, FieldPolygon } from "./field";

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

/** Three adjacent fields on farmland in Kirovohrad oblast. */
export const SEED_FIELDS: Field[] = [
  {
    id: "0b6f3c2e-6a1d-4c1e-9f5b-2f1d3a4b5c61",
    name: "South-1",
    crop: "wheat",
    geometry: rect(32.0, 48.3, 32.0138, 48.3054),
  },
  {
    id: "1c7e4d3f-7b2e-4d2f-8a6c-3e2f4b5c6d72",
    name: "South-2",
    crop: "sunflower",
    geometry: rect(32.0138, 48.3, 32.025, 48.3054),
  },
  {
    id: "2d8f5e4a-8c3f-4e3a-9b7d-4f3a5c6d7e83",
    name: "Ridge",
    crop: "corn",
    geometry: rect(32.0, 48.3062, 32.012, 48.311),
  },
];

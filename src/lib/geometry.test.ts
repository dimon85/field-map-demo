import { describe, expect, it } from "vitest";
import type { FieldPolygon } from "./field";
import { areaHa, describeIssue, sameBoundary, validateGeometry } from "./geometry";
import { SEED_FIELDS } from "./seed";

const [south1, south2] = SEED_FIELDS;

function square(lng: number, lat: number, size: number): FieldPolygon {
  return {
    type: "Polygon",
    coordinates: [
      [
        [lng, lat],
        [lng + size, lat],
        [lng + size, lat + size],
        [lng, lat + size],
        [lng, lat],
      ],
    ],
  };
}

describe("areaHa", () => {
  it("measures a 1.0 x 0.6 km field as about 60 ha", () => {
    expect(areaHa(south1.geometry)).toBeCloseTo(61, 0);
  });
});

describe("validateGeometry", () => {
  it("accepts a field that only shares a border with its neighbour", () => {
    expect(validateGeometry(south2.geometry, [south1])).toEqual([]);
  });

  it("rejects a self-crossing boundary and reports nothing else", () => {
    const bowTie: FieldPolygon = {
      type: "Polygon",
      coordinates: [
        [
          [32.1, 48.4],
          [32.11, 48.41],
          [32.11, 48.4],
          [32.1, 48.41],
          [32.1, 48.4],
        ],
      ],
    };
    expect(validateGeometry(bowTie, SEED_FIELDS)).toEqual([{ kind: "self-intersection" }]);
  });

  it("rejects a field below 0.1 ha", () => {
    const [issue] = validateGeometry(square(32.1, 48.4, 0.0001), []);
    expect(issue).toMatchObject({ kind: "too-small" });
    expect(describeIssue(issue)).toMatch(/^Too small: \d+\.\d{2} ha, minimum is 0\.1 ha\.$/);
  });

  it("reports an overlap with the neighbour's name and area", () => {
    const issues = validateGeometry(square(32.01, 48.301, 0.002), SEED_FIELDS);
    expect(issues).toEqual([
      expect.objectContaining({ kind: "overlap", fieldId: south1.id, fieldName: "South-1" }),
    ]);
    expect(describeIssue(issues[0])).toMatch(/^Overlaps South-1 by \d+\.\d{2} ha\.$/);
  });
});

describe("sameBoundary", () => {
  const ridge = SEED_FIELDS[2].geometry;
  const shifted = (by: number): FieldPolygon => ({
    type: "Polygon",
    coordinates: [ridge.coordinates[0].map(([lng, lat]) => [lng + by, lat] as [number, number])],
  });

  it("treats a copy and a copy rounded to 9 decimals as unchanged", () => {
    expect(sameBoundary(ridge, structuredClone(ridge))).toBe(true);
    expect(sameBoundary(ridge, shifted(1e-10))).toBe(true);
  });

  it("sees a moved corner and a different number of corners", () => {
    expect(sameBoundary(ridge, shifted(1e-6))).toBe(false);
    const triangle: FieldPolygon = {
      type: "Polygon",
      coordinates: [[...ridge.coordinates[0].slice(0, 3), ridge.coordinates[0][0]]],
    };
    expect(sameBoundary(ridge, triangle)).toBe(false);
  });
});

describe("validateGeometry edge cases", () => {
  const polygonOf = (positions: [number, number][]): FieldPolygon => ({
    type: "Polygon",
    coordinates: [positions],
  });

  it("rejects a field above 10 000 ha with its area in the message", () => {
    // About 37 x 56 km, far bigger than any real field.
    const huge = polygonOf([
      [31.5, 48.0],
      [32.0, 48.0],
      [32.0, 48.5],
      [31.5, 48.5],
      [31.5, 48.0],
    ]);
    const issues = validateGeometry(huge, []);
    expect(issues.map((i) => i.kind)).toEqual(["too-large"]);
    expect(describeIssue(issues[0])).toMatch(/^Too large: \d+ ha, maximum is 10000 ha\.$/);
  });

  it("rejects a flat shape whose corners lie on one line", () => {
    const flat = polygonOf([
      [32.0, 48.0],
      [32.01, 48.0],
      [32.02, 48.0],
      [32.0, 48.0],
    ]);
    expect(validateGeometry(flat, [])).not.toEqual([]);
  });
});

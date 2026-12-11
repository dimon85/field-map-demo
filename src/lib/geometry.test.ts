import { describe, expect, it } from "vitest";
import type { FieldPolygon } from "./field";
import { areaHa, describeIssue, validateGeometry } from "./geometry";
import { SEED_FIELDS } from "./seed";

const [north1, north2] = SEED_FIELDS;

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
    expect(areaHa(north1.geometry)).toBeCloseTo(61, 0);
  });
});

describe("validateGeometry", () => {
  it("accepts a field that only shares a border with its neighbour", () => {
    expect(validateGeometry(north2.geometry, [north1])).toEqual([]);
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
      expect.objectContaining({ kind: "overlap", fieldId: north1.id, fieldName: "North-1" }),
    ]);
    expect(describeIssue(issues[0])).toMatch(/^Overlaps North-1 by \d+\.\d{2} ha\.$/);
  });
});

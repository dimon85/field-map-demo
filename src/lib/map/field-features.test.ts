import { describe, expect, it } from "vitest";
import { SEED_FIELDS } from "@/lib/seed";
import { fieldsBounds, toFeatureCollection, toLabelPoints } from "./field-features";

describe("toFeatureCollection", () => {
  it("keeps geometry and adds id, crop and a name + area label", () => {
    const { features } = toFeatureCollection(SEED_FIELDS);
    expect(features).toHaveLength(3);
    expect(features[0].geometry).toBe(SEED_FIELDS[0].geometry);
    expect(features[0].properties).toEqual({
      fieldId: SEED_FIELDS[0].id,
      crop: "wheat",
      label: expect.stringMatching(/^South-1\n\d+\.\d ha$/),
    });
  });
});

describe("fieldsBounds", () => {
  it("covers all seed fields", () => {
    expect(fieldsBounds(SEED_FIELDS)).toEqual([32.0, 48.3, 32.025, 48.311]);
  });

  it("is null without fields", () => {
    expect(fieldsBounds([])).toBeNull();
  });
});

describe("toLabelPoints", () => {
  it("gives exactly one labelled point per field", () => {
    const points = toLabelPoints(SEED_FIELDS);
    expect(points.features).toHaveLength(SEED_FIELDS.length);
    expect(points.features.map((f) => f.properties.fieldId)).toEqual(SEED_FIELDS.map((f) => f.id));
    expect(points.features[2].properties.label).toBe("Ridge\n47.4 ha");
  });

  it("puts the point at the middle of a rectangle", () => {
    // Ridge: 32.000–32.012 E, 48.3062–48.3110 N.
    const [lng, lat] = toLabelPoints([SEED_FIELDS[2]]).features[0].geometry.coordinates;
    expect(lng).toBeCloseTo(32.006, 4);
    expect(lat).toBeCloseTo(48.3086, 4);
  });

  it("keeps the point inside an L-shaped field, where the bounding box centre is outside", () => {
    // A unit square with [0.4..1]x[0.4..1] cut out: the bbox centre (0.5, 0.5) is in the cut.
    const lShape = {
      ...SEED_FIELDS[0],
      geometry: {
        type: "Polygon" as const,
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 0.4],
            [0.4, 0.4],
            [0.4, 1],
            [0, 1],
            [0, 0],
          ] as [number, number][],
        ] as [[number, number][]],
      },
    };
    const [x, y] = toLabelPoints([lShape]).features[0].geometry.coordinates;
    const inBottomArm = y < 0.4 && x > 0 && x < 1;
    const inLeftArm = x < 0.4 && y > 0 && y < 1;
    expect(inBottomArm || inLeftArm).toBe(true);
  });
});

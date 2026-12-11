import { describe, expect, it } from "vitest";
import { SEED_FIELDS } from "@/lib/seed";
import { fieldsBounds, toFeatureCollection } from "./field-features";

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

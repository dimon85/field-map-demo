import { describe, expect, it } from "vitest";
import { fieldSchema } from "./field";
import { SEED_FIELDS } from "./seed";

describe("fieldSchema", () => {
  it("accepts the seed fields", () => {
    for (const field of SEED_FIELDS) expect(fieldSchema.safeParse(field).success).toBe(true);
  });

  it("rejects swapped coordinates (latitude out of range)", () => {
    const [west, south] = [48.3, 132.0];
    const field = {
      ...SEED_FIELDS[0],
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [west, south],
            [west + 0.01, south],
            [west, south + 0.01],
            [west, south],
          ],
        ],
      },
    };
    expect(fieldSchema.safeParse(field).success).toBe(false);
  });

  it("rejects an open ring", () => {
    const ring = SEED_FIELDS[0].geometry.coordinates[0].slice(0, -1);
    const field = { ...SEED_FIELDS[0], geometry: { type: "Polygon", coordinates: [ring] } };
    expect(fieldSchema.safeParse(field).success).toBe(false);
  });

  it("accepts a field without a cadastral number or with a valid one", () => {
    expect(fieldSchema.safeParse(SEED_FIELDS[0]).success).toBe(true);
    const withNumber = { ...SEED_FIELDS[0], cadastralNumber: " 3522586000:02:000:0123 " };
    expect(fieldSchema.parse(withNumber).cadastralNumber).toBe("3522586000:02:000:0123");
  });

  it.each(["3522586000:02:000:123", "3522586000-02-000-0123", "352258600:02:000:0123", "abc"])(
    "rejects a malformed cadastral number %s",
    (cadastralNumber) => {
      expect(fieldSchema.safeParse({ ...SEED_FIELDS[0], cadastralNumber }).success).toBe(false);
    },
  );

  it("trims the name and rejects an empty one", () => {
    expect(fieldSchema.parse({ ...SEED_FIELDS[0], name: "  Ridge  " }).name).toBe("Ridge");
    expect(fieldSchema.safeParse({ ...SEED_FIELDS[0], name: "   " }).success).toBe(false);
  });
});

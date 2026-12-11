import { describe, expect, it } from "vitest";
import { fieldFormSchemaFor, fieldSchema, MAX_CORNERS, NAME_MAX_LENGTH } from "./field";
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

describe("fieldFormSchemaFor", () => {
  const others = [
    { name: "South-1", cadastralNumber: "3522586000:02:000:0123" },
    { name: "Ridge", cadastralNumber: undefined },
  ];
  const schema = fieldFormSchemaFor(others);
  const form = (patch: Partial<{ name: string; cadastralNumber: string }>) => ({
    name: "North",
    crop: "wheat",
    cadastralNumber: "",
    ...patch,
  });
  const messages = (input: unknown) =>
    schema.safeParse(input).error?.issues.map((i) => i.message) ?? [];

  it("accepts a new name and a new cadastral number", () => {
    expect(schema.safeParse(form({ cadastralNumber: "3522586000:02:000:0999" })).success).toBe(true);
  });

  it("rejects a taken name, ignoring case and extra spaces", () => {
    expect(messages(form({ name: "  south-1 " }))).toEqual(['A field named "South-1" already exists']);
    expect(messages(form({ name: "South  -1" }))).toEqual([]);
  });

  it("rejects a cadastral number used by another field, but not an empty one", () => {
    expect(messages(form({ cadastralNumber: " 3522586000:02:000:0123 " }))).toEqual([
      'Already used by "South-1"',
    ]);
    expect(messages(form({ cadastralNumber: "" }))).toEqual([]);
  });

  it("reports a taken name and a bad number together", () => {
    expect(messages(form({ name: "Ridge", cadastralNumber: "123" }))).toEqual([
      'A field named "Ridge" already exists',
      "Format: 0000000000:00:000:0000",
    ]);
  });
});

describe("edge cases", () => {
  const withName = (name: string) => fieldSchema.safeParse({ ...SEED_FIELDS[0], name });
  const firstMessage = (r: { error?: { issues: { message: string }[] } }) => r.error?.issues[0].message;

  it("accepts a name of exactly the maximum length and rejects one character more", () => {
    expect(withName("a".repeat(NAME_MAX_LENGTH)).success).toBe(true);
    expect(firstMessage(withName("a".repeat(NAME_MAX_LENGTH + 1)))).toBe(
      "Name is too long (max 60 characters)",
    );
    expect(withName("a".repeat(300)).success).toBe(false);
  });

  it("trims a name and squeezes inner spaces, non-breaking ones included", () => {
    const parse = (name: string) => fieldSchema.parse({ ...SEED_FIELDS[0], name }).name;
    expect(parse("  North   field  ")).toBe("North field");
    expect(parse("North\u00a0\u00a0field\u00a0")).toBe("North field");
  });

  it("accepts Ukrainian letters, digits and emoji in a name", () => {
    expect(withName("Поле №1 біля ставка 🌾").success).toBe(true);
  });

  it("rejects line breaks and tabs inside a name, but trims them at the ends", () => {
    expect(firstMessage(withName("North\nfield"))).toBe("Name cannot contain line breaks or tabs");
    expect(firstMessage(withName("North\tfield"))).toBe("Name cannot contain line breaks or tabs");
    expect(fieldSchema.parse({ ...SEED_FIELDS[0], name: "North field\n" }).name).toBe("North field");
  });

  it("rejects a 300-character or blank stored cadastral number", () => {
    for (const cadastralNumber of ["1".repeat(300), "   "]) {
      expect(fieldSchema.safeParse({ ...SEED_FIELDS[0], cadastralNumber }).success).toBe(false);
    }
  });

  it("treats a blank cadastral number in the form as none", () => {
    const parsed = fieldFormSchemaFor().parse({ name: "North", crop: "wheat", cadastralNumber: "   " });
    expect(parsed.cadastralNumber).toBeUndefined();
  });

  const ringOf = (positions: number[][]) => ({
    ...SEED_FIELDS[0],
    geometry: { type: "Polygon", coordinates: [positions] },
  });
  const square = [
    [32, 48],
    [32.01, 48],
    [32.01, 48.01],
    [32, 48.01],
    [32, 48],
  ];

  it.each([
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["longitude beyond 180", 180.5],
  ])("rejects a coordinate that is %s", (_label, bad) => {
    const positions = square.map((p) => [...p]);
    positions[1][0] = bad;
    expect(fieldSchema.safeParse(ringOf(positions)).success).toBe(false);
  });

  it("rejects a ring with fewer than 4 positions", () => {
    expect(fieldSchema.safeParse(ringOf([[32, 48], [32.01, 48], [32, 48]])).success).toBe(false);
  });

  it(`accepts ${MAX_CORNERS} corners and rejects more`, () => {
    const circle = (corners: number) => {
      const ring = Array.from({ length: corners }, (_, i) => {
        const a = (2 * Math.PI * i) / corners;
        return [32 + 0.01 * Math.cos(a), 48 + 0.01 * Math.sin(a)];
      });
      return [...ring, ring[0]];
    };
    expect(fieldSchema.safeParse(ringOf(circle(MAX_CORNERS))).success).toBe(true);
    expect(fieldSchema.safeParse(ringOf(circle(MAX_CORNERS + 1))).success).toBe(false);
  });
});

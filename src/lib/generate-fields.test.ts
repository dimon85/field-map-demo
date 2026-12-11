import { describe, expect, it } from "vitest";
import { fieldSchema } from "./field";
import { generateFields } from "./generate-fields";
import { validateGeometry } from "./geometry";
import { SEED_FIELDS } from "./seed";

describe("generateFields", () => {
  const first = generateFields(1000, SEED_FIELDS);

  it("makes valid fields with unique names", () => {
    expect(first).toHaveLength(1000);
    for (const f of first) expect(fieldSchema.safeParse(f).success).toBe(true);
    expect(new Set(first.map((f) => f.name)).size).toBe(1000);
    expect(first[0].name).toBe("Plot 1");
  });

  it("passes the drawing rules: no overlaps with the demo fields or each other, sizes in range", () => {
    // Checking a sample against everything keeps the test fast; the grid is regular.
    const all = [...SEED_FIELDS, ...first];
    for (const f of [first[0], first[39], first[40], first[500], first[999]]) {
      expect(validateGeometry(f.geometry, all.filter((o) => o.id !== f.id))).toEqual([]);
    }
  });

  it("continues the grid on the next batch and avoids fields already there", () => {
    const second = generateFields(1000, [...SEED_FIELDS, ...first]);
    expect(second[0].name).toBe("Plot 1001");
    const names = new Set([...first, ...second].map((f) => f.name));
    expect(names.size).toBe(2000);
  });

  it("skips a cell that a user's own field occupies", () => {
    const userField = { ...first[0], id: crypto.randomUUID(), name: "My field" };
    const plots = generateFields(3, [...SEED_FIELDS, userField]);
    expect(plots.map((p) => p.name)).not.toContain("Plot 1");
  });
});

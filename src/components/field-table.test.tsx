import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { areaHa } from "@/lib/geometry";
import { SEED_FIELDS } from "@/lib/seed";
import { useFieldsStore } from "@/store/fields-store";
import { FieldTable } from "./field-table";

// Every row render computes its area: counting calls counts row renders.
vi.mock("@/lib/geometry", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/geometry")>();
  return { ...actual, areaHa: vi.fn(actual.areaHa) };
});

beforeEach(() => {
  localStorage.clear();
  act(() => useFieldsStore.getState().reset());
});

describe("FieldTable", () => {
  it("re-renders only the rows whose hover or selection changed", async () => {
    const user = userEvent.setup();
    render(<FieldTable />);
    const [first, second] = SEED_FIELDS.map((f) => screen.getByRole("button", { name: f.name }));

    vi.mocked(areaHa).mockClear();
    await user.hover(first);
    expect(useFieldsStore.getState().hoveredId).toBe(SEED_FIELDS[0].id);
    expect(areaHa).toHaveBeenCalledOnce();

    vi.mocked(areaHa).mockClear();
    await user.hover(second);
    expect(areaHa).toHaveBeenCalledTimes(2);

    vi.mocked(areaHa).mockClear();
    await user.click(second);
    expect(useFieldsStore.getState().selectedId).toBe(SEED_FIELDS[1].id);
    expect(areaHa).toHaveBeenCalledOnce();
  });
});

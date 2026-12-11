import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEED_FIELDS } from "@/lib/seed";
import { useFieldsStore } from "@/store/fields-store";
import { StorageWarning } from "./storage-warning";

beforeEach(() => {
  localStorage.clear();
  act(() => useFieldsStore.getState().reset());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("StorageWarning", () => {
  it("warns while saves do not fit and hides after one that does", () => {
    render(<StorageWarning />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    act(() => useFieldsStore.getState().removeField(SEED_FIELDS[0].id));
    expect(screen.getByRole("alert")).toHaveTextContent("Too many fields to save in this browser");

    setItem.mockRestore();
    act(() => useFieldsStore.getState().reset());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

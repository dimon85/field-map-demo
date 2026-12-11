import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { useFieldsStore } from "@/store/fields-store";
import { FieldsPanel } from "./fields-panel";

beforeEach(() => {
  localStorage.clear();
  act(() => useFieldsStore.getState().reset());
});

function rowNames() {
  const body = screen.getAllByRole("rowgroup")[1];
  return within(body)
    .getAllByRole("button")
    .map((b) => b.textContent);
}

describe("FieldsPanel", () => {
  it("lists every field with its crop and area, plus the total", () => {
    render(<FieldsPanel />);
    expect(rowNames()).toEqual(["South-1", "South-2", "Ridge"]);
    expect(screen.getByText(/3 of 3 fields · \d+\.\d ha/)).toBeInTheDocument();
  });

  it("sorts by area when the header is clicked", async () => {
    const user = userEvent.setup();
    render(<FieldsPanel />);
    const areaHeader = screen.getByRole("columnheader", { name: /ha/ });

    await user.click(within(areaHeader).getByRole("button"));
    const first = rowNames();
    expect(areaHeader).toHaveAttribute("aria-sort", expect.stringMatching(/ascending|descending/));

    await user.click(within(areaHeader).getByRole("button"));
    expect(rowNames()).toEqual([...first].reverse());
  });

  it("selects a field from the table, also by keyboard", async () => {
    const user = userEvent.setup();
    render(<FieldsPanel />);

    await user.click(screen.getByRole("button", { name: "Ridge" }));
    expect(useFieldsStore.getState().selectedId).toBe(useFieldsStore.getState().fields[2].id);
    expect(useFieldsStore.getState().selectionSource).toBe("table");
    expect(screen.getByRole("button", { name: "Ridge" })).toHaveAttribute("aria-pressed", "true");

    screen.getByRole("button", { name: "South-1" }).focus();
    await user.keyboard("{Enter}");
    expect(useFieldsStore.getState().selectedId).toBe(useFieldsStore.getState().fields[0].id);
  });

  it("filters the table and the total by crop", async () => {
    const user = userEvent.setup();
    render(<FieldsPanel />);

    await user.click(screen.getByRole("checkbox", { name: /wheat/ }));
    expect(rowNames()).toEqual(["South-2", "Ridge"]);
    expect(screen.getByText(/2 of 3 fields/)).toBeInTheDocument();

    for (const crop of ["sunflower", "corn"]) {
      await user.click(screen.getByRole("checkbox", { name: new RegExp(crop) }));
    }
    expect(screen.getByText("No fields match the filter.")).toBeInTheDocument();
  });
});

describe("loading skeleton", () => {
  it("shows placeholders instead of demo fields until saved fields are read", () => {
    act(() => useFieldsStore.setState({ hydrated: false }));
    render(<FieldsPanel />);
    expect(screen.getByRole("status", { name: "Loading fields" })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    act(() => useFieldsStore.setState({ hydrated: true }));
    expect(screen.queryByRole("status", { name: "Loading fields" })).not.toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("does not come back when the demo data is reset", () => {
    act(() => useFieldsStore.getState().reset());
    expect(useFieldsStore.getState().hydrated).toBe(true);
  });
});

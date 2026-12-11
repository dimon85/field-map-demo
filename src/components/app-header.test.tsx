import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { SEED_FIELDS } from "@/lib/seed";
import { useFieldsStore } from "@/store/fields-store";
import { AppHeader } from "./app-header";
import { DrawHint } from "./draw-hint";
import { FieldsPanel } from "./fields-panel";

beforeEach(() => {
  localStorage.clear();
  act(() => useFieldsStore.getState().reset());
});

function renderShell() {
  const user = userEvent.setup();
  render(
    <>
      <AppHeader />
      <FieldsPanel />
      <DrawHint />
    </>,
  );
  return user;
}

describe("app header", () => {
  it("hides and shows the fields panel", async () => {
    const user = renderShell();
    const toggle = screen.getByRole("button", { name: "Hide fields panel" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("complementary", { name: "Fields" })).toBeInTheDocument();

    await user.click(toggle);
    expect(screen.queryByRole("complementary", { name: "Fields" })).not.toBeInTheDocument();
    const showToggle = screen.getByRole("button", { name: "Show fields panel" });
    expect(showToggle).toHaveAttribute("aria-expanded", "false");

    await user.click(showToggle);
    expect(screen.getByRole("complementary", { name: "Fields" })).toBeInTheDocument();
  });

  it("starts drawing from the header and shows the hint over the map, also with the panel hidden", async () => {
    const user = renderShell();
    await user.click(screen.getByRole("button", { name: "Hide fields panel" }));
    await user.click(screen.getByRole("button", { name: "+ Add field" }));

    expect(useFieldsStore.getState().mode).toBe("draw");
    expect(screen.getByText(/click the first corner to close/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel drawing" }));
    expect(useFieldsStore.getState().mode).toBe("view");
    expect(screen.queryByText(/click the first corner to close/i)).not.toBeInTheDocument();
  });
});

describe("empty state", () => {
  it("points to Add field when the farm has no fields", () => {
    act(() => {
      for (const f of SEED_FIELDS) useFieldsStore.getState().removeField(f.id);
    });
    renderShell();
    expect(screen.getByText("No fields yet. Use “Add field” to draw the first one.")).toBeInTheDocument();
  });
});

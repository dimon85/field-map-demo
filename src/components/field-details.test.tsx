import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { SEED_FIELDS } from "@/lib/seed";
import { useFieldsStore } from "@/store/fields-store";
import { AppHeader } from "./app-header";
import { FieldDetails } from "./field-details";
import { FieldsPanel } from "./fields-panel";

const ridge = SEED_FIELDS[2];
const stored = () => useFieldsStore.getState().fields.find((f) => f.id === ridge.id);

beforeEach(() => {
  localStorage.clear();
  act(() => {
    useFieldsStore.getState().reset();
    useFieldsStore.getState().select(ridge.id);
  });
});

function renderPanels() {
  const user = userEvent.setup();
  render(
    <>
      <AppHeader />
      <FieldsPanel />
      <FieldDetails />
    </>,
  );
  return user;
}

describe("field details panel", () => {
  it("is shown only while a field is selected and closes with the close button", async () => {
    const user = renderPanels();
    expect(screen.getByRole("complementary", { name: "Field Ridge" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close field details" }));
    expect(useFieldsStore.getState().selectedId).toBeNull();
    expect(screen.queryByRole("complementary", { name: /^Field / })).not.toBeInTheDocument();
  });

  it("saves name, crop and cadastral number", async () => {
    const user = renderPanels();
    expect(screen.getByLabelText("Name")).toHaveValue("Ridge");
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "  Ridge   East ");
    await user.click(screen.getByRole("combobox", { name: "Crop" }));
    await user.click(await screen.findByRole("option", { name: "soy" }));
    await user.type(screen.getByLabelText(/Cadastral number/), "3522586000:02:000:0123");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(stored()).toMatchObject({
      name: "Ridge East",
      crop: "soy",
      cadastralNumber: "3522586000:02:000:0123",
    });
    expect(screen.getByRole("complementary", { name: "Field Ridge East" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("shows validation errors and does not save invalid input", async () => {
    const user = renderPanels();

    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText(/Cadastral number/), "12345");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Name is required")).toBeInTheDocument();
    expect(screen.getByText("Format: 0000000000:00:000:0000")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
    expect(stored()).toEqual(ridge);
  });

  it("refuses a name another field already has", async () => {
    const user = renderPanels();
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "south-1");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText('A field named "South-1" already exists')).toBeInTheDocument();
    expect(stored()).toEqual(ridge);
  });

  it("refuses a cadastral number another field already has", async () => {
    act(() =>
      useFieldsStore
        .getState()
        .updateField(SEED_FIELDS[0].id, { cadastralNumber: "3522586000:02:000:0123" }),
    );
    const user = renderPanels();
    await user.type(screen.getByLabelText(/Cadastral number/), "3522586000:02:000:0123");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText('Already used by "South-1"')).toBeInTheDocument();
    expect(stored()).toEqual(ridge);
  });

  it("stops typing at the maximum name and cadastral number length", async () => {
    const user = renderPanels();
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "x".repeat(70));
    expect(screen.getByLabelText("Name")).toHaveValue("x".repeat(60));
    await user.type(screen.getByLabelText(/Cadastral number/), "1".repeat(30));
    expect(screen.getByLabelText(/Cadastral number/)).toHaveValue("1".repeat(22));
  });

  it("discards unsaved changes", async () => {
    const user = renderPanels();
    await user.type(screen.getByLabelText("Name"), " 2");
    await user.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(screen.getByLabelText("Name")).toHaveValue("Ridge");
    expect(stored()).toEqual(ridge);
  });

  it("removes a cadastral number when the input is cleared", async () => {
    act(() =>
      useFieldsStore.getState().updateField(ridge.id, { cadastralNumber: "3522586000:02:000:0123" }),
    );
    const user = renderPanels();
    await user.clear(screen.getByLabelText(/Cadastral number/));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(stored()?.cadastralNumber).toBeUndefined();
  });
});

describe("boundary editing panel", () => {
  it("switches to the boundary editor and back on cancel", async () => {
    const user = renderPanels();
    await user.click(screen.getByRole("button", { name: "Edit boundary" }));
    expect(useFieldsStore.getState().mode).toBe("edit");
    // Nothing moved yet, so there is nothing to save.
    expect(screen.getByRole("button", { name: "Save boundary" })).toBeDisabled();
    expect(screen.getByRole("complementary", { name: "Edit boundary of Ridge" })).toBeInTheDocument();
    // Drawing a new field is not offered while a boundary is being edited.
    expect(screen.getByRole("button", { name: "+ Add field" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(useFieldsStore.getState().mode).toBe("view");
    expect(screen.getByRole("complementary", { name: "Field Ridge" })).toBeInTheDocument();
  });

  it("shows why a boundary cannot be saved", async () => {
    const user = renderPanels();
    await user.click(screen.getByRole("button", { name: "Edit boundary" }));
    act(() => useFieldsStore.getState().updateEditDraft(SEED_FIELDS[0].geometry));
    await user.click(screen.getByRole("button", { name: "Save boundary" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/overlaps/i);
    expect(stored()).toEqual(ridge);
  });
});

describe("delete and reset", () => {
  it("deletes a field only after confirmation", async () => {
    const user = renderPanels();

    await user.click(screen.getByRole("button", { name: "Delete field" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Ridge?" });
    // Cancel has focus first, so Enter does not delete by accident.
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(dialog).not.toBeInTheDocument();
    expect(stored()).toBeDefined();

    await user.click(screen.getByRole("button", { name: "Delete field" }));
    // The panel button and the dialog action share a name; click the one in the dialog.
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete field" }),
    );
    expect(stored()).toBeUndefined();
    expect(screen.queryByRole("complementary", { name: /^Field / })).not.toBeInTheDocument();
  });

  it("resets to the demo fields after confirmation", async () => {
    act(() => useFieldsStore.getState().removeField(SEED_FIELDS[0].id));
    const user = renderPanels();

    await user.click(screen.getByRole("button", { name: "Reset demo data" }));
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(useFieldsStore.getState().fields).toEqual(SEED_FIELDS);
  });
});

import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { SEED_FIELDS } from "@/lib/seed";
import { useFieldsStore } from "@/store/fields-store";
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
    await user.type(screen.getByLabelText("Name"), "  Ridge East ");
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

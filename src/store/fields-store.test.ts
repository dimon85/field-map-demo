import { beforeEach, describe, expect, it, vi } from "vitest";
import { SEED_FIELDS } from "@/lib/seed";
import { STORAGE_KEY, useFieldsStore } from "./fields-store";

const newField = {
  ...SEED_FIELDS[0],
  id: "3e9a6f5b-9d4a-4f4b-8c8e-5a4b6d7e8f94",
  name: "South",
};

beforeEach(() => {
  localStorage.clear();
  useFieldsStore.getState().reset();
});

describe("fields store", () => {
  it("starts from the seed on the first visit without warnings", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await useFieldsStore.persist.rehydrate();
    expect(useFieldsStore.getState().fields).toEqual(SEED_FIELDS);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("adds, updates and removes fields", () => {
    const { addField, updateField, removeField } = useFieldsStore.getState();

    addField(newField);
    expect(useFieldsStore.getState().fields).toHaveLength(4);

    updateField(newField.id, { name: "South-2", crop: "soy" });
    expect(useFieldsStore.getState().fields.at(-1)).toMatchObject({ name: "South-2", crop: "soy" });

    removeField(newField.id);
    expect(useFieldsStore.getState().fields).toEqual(SEED_FIELDS);
  });

  it("keeps one selection and clears it when the selected field is removed", () => {
    const { select, removeField } = useFieldsStore.getState();
    select(SEED_FIELDS[0].id);
    select(SEED_FIELDS[1].id);
    expect(useFieldsStore.getState().selectedId).toBe(SEED_FIELDS[1].id);

    removeField(SEED_FIELDS[1].id);
    expect(useFieldsStore.getState().selectedId).toBeNull();
  });

  it("restores fields after a reload but not the selection", async () => {
    useFieldsStore.getState().addField(newField);
    useFieldsStore.getState().select(newField.id);

    // Simulate a reload: memory is lost, storage is kept.
    const stored = localStorage.getItem(STORAGE_KEY);
    useFieldsStore.setState({ fields: [], selectedId: null });
    localStorage.setItem(STORAGE_KEY, stored!);
    await useFieldsStore.persist.rehydrate();

    expect(useFieldsStore.getState().fields).toHaveLength(4);
    expect(useFieldsStore.getState().selectedId).toBeNull();
  });

  it("falls back to the seed when stored data is corrupt", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state: { fields: [{ id: "x", name: "" }] }, version: 1 }),
    );

    await useFieldsStore.persist.rehydrate();

    expect(useFieldsStore.getState().fields).toEqual(SEED_FIELDS);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});

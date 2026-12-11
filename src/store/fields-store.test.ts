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

describe("UI state", () => {
  it("remembers where a selection came from", () => {
    const { select } = useFieldsStore.getState();
    select(SEED_FIELDS[0].id, "map");
    expect(useFieldsStore.getState().selectionSource).toBe("map");
    select(null);
    expect(useFieldsStore.getState().selectionSource).toBeNull();
  });

  it("clears the selection when the filter hides the selected field", () => {
    const { select, toggleCrop } = useFieldsStore.getState();
    select(SEED_FIELDS[0].id); // wheat
    toggleCrop("corn");
    expect(useFieldsStore.getState().selectedId).toBe(SEED_FIELDS[0].id);
    toggleCrop("wheat");
    expect(useFieldsStore.getState().selectedId).toBeNull();
    toggleCrop("wheat");
    expect(useFieldsStore.getState().visibleCrops).toContain("wheat");
  });

  it("does not persist selection, hover or filter", () => {
    const { select, hover, toggleCrop, addField } = useFieldsStore.getState();
    select(SEED_FIELDS[0].id);
    hover(SEED_FIELDS[1].id);
    toggleCrop("soy");
    addField(newField);
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(Object.keys(stored.state)).toEqual(["fields"]);
  });

  it("saves only when fields change, not on UI-only updates", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const { select, hover, toggleCrop, togglePanel, addField } = useFieldsStore.getState();

    select(SEED_FIELDS[0].id);
    hover(SEED_FIELDS[1].id);
    toggleCrop("soy");
    togglePanel();
    expect(setItem).not.toHaveBeenCalled();

    addField(newField);
    expect(setItem).toHaveBeenCalledOnce();
    setItem.mockRestore();
  });
});

describe("drawing", () => {
  const emptyArea = {
    type: "Polygon" as const,
    coordinates: [
      [
        [32.014, 48.3064],
        [32.023, 48.3064],
        [32.023, 48.3105],
        [32.014, 48.3105],
        [32.014, 48.3064],
      ] as [number, number][],
    ] as [[number, number][]],
  };
  const overlapping = {
    type: "Polygon" as const,
    coordinates: [
      [
        [32.005, 48.301],
        [32.009, 48.301],
        [32.009, 48.304],
        [32.005, 48.304],
        [32.005, 48.301],
      ] as [number, number][],
    ] as [[number, number][]],
  };

  it("adds a valid shape as a new selected wheat field and leaves draw mode", () => {
    const { startDrawing, finishDrawing } = useFieldsStore.getState();
    startDrawing();
    expect(useFieldsStore.getState().mode).toBe("draw");

    finishDrawing(emptyArea);
    const s = useFieldsStore.getState();
    expect(s.mode).toBe("view");
    expect(s.fields).toHaveLength(4);
    expect(s.fields[3]).toMatchObject({ name: "Field 4", crop: "wheat", geometry: emptyArea });
    expect(s.selectedId).toBe(s.fields[3].id);
  });

  it("rejects an overlapping shape with the rule's message and keeps drawing", () => {
    const { startDrawing, finishDrawing } = useFieldsStore.getState();
    startDrawing();
    finishDrawing(overlapping);
    const s = useFieldsStore.getState();
    expect(s.mode).toBe("draw");
    expect(s.fields).toHaveLength(3);
    expect(s.drawErrors).toEqual([expect.stringMatching(/^Overlaps South-1 by/)]);
  });

  it("makes the new field visible when its crop is filtered out", () => {
    const { toggleCrop, startDrawing, finishDrawing } = useFieldsStore.getState();
    toggleCrop("wheat");
    startDrawing();
    finishDrawing(emptyArea);
    expect(useFieldsStore.getState().visibleCrops).toContain("wheat");
  });

  it("does not reuse an existing name", () => {
    const { updateField, startDrawing, finishDrawing } = useFieldsStore.getState();
    updateField(SEED_FIELDS[0].id, { name: "Field 4" });
    startDrawing();
    finishDrawing(emptyArea);
    expect(useFieldsStore.getState().fields.at(-1)?.name).toBe("Field 5");
  });

  it("cancel clears errors and returns to view mode", () => {
    const { startDrawing, finishDrawing, cancelDrawing } = useFieldsStore.getState();
    startDrawing();
    finishDrawing(overlapping);
    cancelDrawing();
    expect(useFieldsStore.getState()).toMatchObject({ mode: "view", drawErrors: [] });
  });

  describe("boundary editing", () => {
    const ridge = SEED_FIELDS[2];

    it("starts only with a selected field, from its saved boundary", () => {
      const { startEditing, select } = useFieldsStore.getState();
      startEditing();
      expect(useFieldsStore.getState().mode).toBe("view");
      select(ridge.id);
      startEditing();
      expect(useFieldsStore.getState()).toMatchObject({ mode: "edit", editDraft: ridge.geometry });
    });

    it("saves a valid draft and returns to view mode", () => {
      const { select, startEditing, updateEditDraft, finishEditing } = useFieldsStore.getState();
      select(ridge.id);
      startEditing();
      updateEditDraft(emptyArea);
      finishEditing();
      const state = useFieldsStore.getState();
      expect(state.fields.find((f) => f.id === ridge.id)?.geometry).toEqual(emptyArea);
      expect(state).toMatchObject({ mode: "view", editDraft: null, editErrors: [] });
      expect(state.selectedId).toBe(ridge.id);
    });

    it("does not count the field being edited as an overlap", () => {
      const { select, startEditing, finishEditing } = useFieldsStore.getState();
      select(ridge.id);
      startEditing();
      finishEditing();
      expect(useFieldsStore.getState()).toMatchObject({ mode: "view", editErrors: [] });
    });

    it("keeps editing with the rule's message when the draft overlaps a neighbour", () => {
      const { select, startEditing, updateEditDraft, finishEditing } = useFieldsStore.getState();
      select(ridge.id);
      startEditing();
      updateEditDraft(overlapping);
      finishEditing();
      const state = useFieldsStore.getState();
      expect(state.mode).toBe("edit");
      expect(state.editErrors).toEqual([expect.stringMatching(/overlaps/i)]);
      expect(state.fields.find((f) => f.id === ridge.id)?.geometry).toEqual(ridge.geometry);
    });

    it("cancel keeps the saved boundary", () => {
      const { select, startEditing, updateEditDraft, cancelEditing } = useFieldsStore.getState();
      select(ridge.id);
      startEditing();
      updateEditDraft(emptyArea);
      cancelEditing();
      const state = useFieldsStore.getState();
      expect(state).toMatchObject({ mode: "view", editDraft: null });
      expect(state.fields.find((f) => f.id === ridge.id)?.geometry).toEqual(ridge.geometry);
    });

    it("selecting another field abandons the edit", () => {
      const { select, startEditing } = useFieldsStore.getState();
      select(ridge.id);
      startEditing();
      select(SEED_FIELDS[0].id);
      expect(useFieldsStore.getState()).toMatchObject({ mode: "view", editDraft: null });
    });
  });
});

describe("when localStorage is full", () => {
  it("keeps changes in memory, flags it once, and clears the flag after a save that fits", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const { addField, hover } = useFieldsStore.getState();

    expect(() => addField(newField)).not.toThrow();
    expect(useFieldsStore.getState()).toMatchObject({ storageFull: true });
    expect(useFieldsStore.getState().fields).toHaveLength(4);
    // One save for the change; setting the flag does not change fields, so no second save and no loop.
    expect(setItem).toHaveBeenCalledOnce();

    hover(newField.id);
    expect(setItem).toHaveBeenCalledOnce();

    setItem.mockRestore();
    useFieldsStore.getState().removeField(newField.id);
    expect(useFieldsStore.getState().storageFull).toBe(false);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).state.fields).toEqual(SEED_FIELDS);
  });
});

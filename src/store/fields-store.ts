import { z } from "zod";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { CROPS, fieldSchema, type Crop, type Field } from "@/lib/field";
import { describeIssue, validateGeometry } from "@/lib/geometry";
import { createSafeStorage, saveOnlyWhenChanged } from "@/lib/safe-storage";
import type { FieldPolygon } from "@/lib/field";
import { SEED_FIELDS } from "@/lib/seed";

export const STORAGE_KEY = "field-map-demo/fields";

type FieldPatch = Partial<Pick<Field, "name" | "crop" | "cadastralNumber" | "geometry">>;

export type MapMode = "view" | "draw" | "edit";

/** Where a selection came from: the map only moves the camera for selections made elsewhere. */
export type SelectionSource = "map" | "table";

interface FieldsState {
  // Data (persisted)
  fields: Field[];
  // UI state (per session)
  selectedId: string | null;
  selectionSource: SelectionSource | null;
  hoveredId: string | null;
  visibleCrops: Crop[];
  mode: MapMode;
  /** Why the last drawn shape was rejected; empty when there is nothing to show. */
  drawErrors: string[];
  /** The boundary being edited, as it is now on the map; null outside edit mode. */
  editDraft: FieldPolygon | null;
  /** Why the edited boundary could not be saved; empty when there is nothing to show. */
  editErrors: string[];
  /** Whether the left panel (filter and table) is shown; hidden gives the map the room. */
  panelOpen: boolean;
  /** False until saved fields are read from storage; the panel shows a skeleton meanwhile. */
  hydrated: boolean;
  /** True when the last save did not fit in localStorage: changes live only in this tab. */
  storageFull: boolean;

  addField(field: Field): void;
  /** Adds many fields in one update, without geometry checks; for generated test data. */
  addFields(fields: Field[]): void;
  updateField(id: string, patch: FieldPatch): void;
  removeField(id: string): void;
  select(id: string | null, source?: SelectionSource): void;
  hover(id: string | null): void;
  toggleCrop(crop: Crop): void;
  togglePanel(): void;
  startDrawing(): void;
  cancelDrawing(): void;
  /** Validates a closed shape: adds and selects it as a new field, or keeps drawing with errors. */
  finishDrawing(geometry: FieldPolygon): void;
  /** Starts editing the selected field's boundary. */
  startEditing(): void;
  updateEditDraft(geometry: FieldPolygon): void;
  cancelEditing(): void;
  /** Validates the draft against the other fields: saves it, or stays in edit mode with errors. */
  finishEditing(): void;
  reset(): void;
}

const INITIAL_UI = {
  selectedId: null,
  selectionSource: null,
  hoveredId: null,
  visibleCrops: [...CROPS],
  mode: "view",
  drawErrors: [],
  editDraft: null,
  editErrors: [],
  panelOpen: true,
} satisfies Partial<FieldsState>;

const VIEW_MODE = { mode: "view", editDraft: null, editErrors: [] } satisfies Partial<FieldsState>;

const NEW_FIELD_CROP: Crop = "wheat";

/** "Field 4", or the next free number if that name is taken. */
function nextFieldName(fields: Field[]): string {
  const names = new Set(fields.map((f) => f.name));
  let n = fields.length + 1;
  while (names.has(`Field ${n}`)) n += 1;
  return `Field ${n}`;
}

const persistedSchema = z.object({ fields: z.array(fieldSchema) });

const jsonStorage = createJSONStorage<{ fields: Field[] }>(() =>
  createSafeStorage(
    () => localStorage,
    (full) => {
      // Changing the flag is a store update too; changing it only when it differs avoids a loop.
      if (useFieldsStore.getState().storageFull !== full) useFieldsStore.setState({ storageFull: full });
    },
  ),
);
// Only fields are persisted: skip the save (and serialising every field) when they did not change.
const persistedStorage = jsonStorage && saveOnlyWhenChanged(jsonStorage, (state) => state.fields);

export const useFieldsStore = create<FieldsState>()(
  persist(
    (set) => ({
      fields: SEED_FIELDS,
      ...INITIAL_UI,
      // Not part of INITIAL_UI: resetting the demo data must not bring the skeleton back.
      hydrated: false,
      // Not part of INITIAL_UI either: only the next save can tell whether storage has room.
      storageFull: false,
      addField: (field) => set((s) => ({ fields: [...s.fields, field] })),
      addFields: (fields) => set((s) => ({ fields: [...s.fields, ...fields] })),
      updateField: (id, patch) =>
        set((s) => ({ fields: s.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)) })),
      removeField: (id) =>
        set((s) => ({
          fields: s.fields.filter((f) => f.id !== id),
          selectedId: s.selectedId === id ? null : s.selectedId,
          hoveredId: s.hoveredId === id ? null : s.hoveredId,
        })),
      select: (id, source = "table") =>
        set((s) => ({
          selectedId: id,
          selectionSource: id ? source : null,
          // Picking another field abandons an unsaved boundary edit.
          ...(s.mode === "edit" && id !== s.selectedId ? VIEW_MODE : {}),
        })),
      hover: (id) => set({ hoveredId: id }),
      togglePanel: () => set((s) => ({ panelOpen: !s.panelOpen })),
      toggleCrop: (crop) =>
        set((s) => {
          const visibleCrops = s.visibleCrops.includes(crop)
            ? s.visibleCrops.filter((c) => c !== crop)
            : [...s.visibleCrops, crop];
          // A field hidden by the filter cannot stay selected.
          const selected = s.fields.find((f) => f.id === s.selectedId);
          const keepSelection = selected ? visibleCrops.includes(selected.crop) : false;
          if (keepSelection) return { visibleCrops };
          return {
            visibleCrops,
            selectedId: null,
            selectionSource: null,
            ...(s.mode === "edit" ? VIEW_MODE : {}),
          };
        }),
      startDrawing: () =>
        set({ mode: "draw", drawErrors: [], selectedId: null, selectionSource: null }),
      cancelDrawing: () => set({ mode: "view", drawErrors: [] }),
      finishDrawing: (geometry) =>
        set((s) => {
          const issues = validateGeometry(geometry, s.fields);
          if (issues.length > 0) return { drawErrors: issues.map(describeIssue) };
          const field: Field = {
            id: crypto.randomUUID(),
            name: nextFieldName(s.fields),
            crop: NEW_FIELD_CROP,
            geometry,
          };
          return {
            fields: [...s.fields, field],
            mode: "view",
            drawErrors: [],
            selectedId: field.id,
            selectionSource: "map",
            // The new field must be visible even if its crop was filtered out.
            visibleCrops: s.visibleCrops.includes(field.crop)
              ? s.visibleCrops
              : [...s.visibleCrops, field.crop],
          };
        }),
      startEditing: () =>
        set((s) => {
          const field = s.fields.find((f) => f.id === s.selectedId);
          if (!field || s.mode !== "view") return {};
          return { mode: "edit", editDraft: field.geometry, editErrors: [] };
        }),
      updateEditDraft: (geometry) => set({ editDraft: geometry }),
      cancelEditing: () => set(VIEW_MODE),
      finishEditing: () =>
        set((s) => {
          const id = s.selectedId;
          if (s.mode !== "edit" || !s.editDraft || !id) return {};
          const others = s.fields.filter((f) => f.id !== id);
          const issues = validateGeometry(s.editDraft, others);
          if (issues.length > 0) return { editErrors: issues.map(describeIssue) };
          const geometry = s.editDraft;
          return {
            fields: s.fields.map((f) => (f.id === id ? { ...f, geometry } : f)),
            ...VIEW_MODE,
          };
        }),
      reset: () => set({ fields: SEED_FIELDS, ...INITIAL_UI }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      // Hydrated explicitly after mount (see FieldMapLoader): the static export renders
      // without localStorage, so automatic hydration would make server and client HTML differ.
      skipHydration: true,
      onRehydrateStorage: () => () => useFieldsStore.setState({ hydrated: true }),
      storage: persistedStorage,
      // Only data is persisted; selection, hover and filter are per session.
      partialize: (s) => ({ fields: s.fields }),
      // Stored data is untrusted: parse it, and fall back to the seed if it is broken.
      merge: (persisted, current) => {
        // First visit: nothing stored yet.
        if (persisted === undefined) return current;
        const parsed = persistedSchema.safeParse(persisted);
        if (!parsed.success) {
          console.warn("Ignoring invalid stored fields", z.prettifyError(parsed.error));
          return current;
        }
        return { ...current, fields: parsed.data.fields };
      },
    },
  ),
);

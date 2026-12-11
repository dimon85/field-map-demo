import { z } from "zod";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { CROPS, fieldSchema, type Crop, type Field } from "@/lib/field";
import { describeIssue, validateGeometry } from "@/lib/geometry";
import type { FieldPolygon } from "@/lib/field";
import { SEED_FIELDS } from "@/lib/seed";

export const STORAGE_KEY = "field-map-demo/fields";

type FieldPatch = Partial<Pick<Field, "name" | "crop" | "cadastralNumber" | "geometry">>;

export type MapMode = "view" | "draw";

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

  addField(field: Field): void;
  updateField(id: string, patch: FieldPatch): void;
  removeField(id: string): void;
  select(id: string | null, source?: SelectionSource): void;
  hover(id: string | null): void;
  toggleCrop(crop: Crop): void;
  startDrawing(): void;
  cancelDrawing(): void;
  /** Validates a closed shape: adds and selects it as a new field, or keeps drawing with errors. */
  finishDrawing(geometry: FieldPolygon): void;
  reset(): void;
}

const INITIAL_UI = {
  selectedId: null,
  selectionSource: null,
  hoveredId: null,
  visibleCrops: [...CROPS],
  mode: "view",
  drawErrors: [],
} satisfies Partial<FieldsState>;

const NEW_FIELD_CROP: Crop = "wheat";

/** "Field 4", or the next free number if that name is taken. */
function nextFieldName(fields: Field[]): string {
  const names = new Set(fields.map((f) => f.name));
  let n = fields.length + 1;
  while (names.has(`Field ${n}`)) n += 1;
  return `Field ${n}`;
}

const persistedSchema = z.object({ fields: z.array(fieldSchema) });

export const useFieldsStore = create<FieldsState>()(
  persist(
    (set) => ({
      fields: SEED_FIELDS,
      ...INITIAL_UI,
      addField: (field) => set((s) => ({ fields: [...s.fields, field] })),
      updateField: (id, patch) =>
        set((s) => ({ fields: s.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)) })),
      removeField: (id) =>
        set((s) => ({
          fields: s.fields.filter((f) => f.id !== id),
          selectedId: s.selectedId === id ? null : s.selectedId,
          hoveredId: s.hoveredId === id ? null : s.hoveredId,
        })),
      select: (id, source = "table") =>
        set({ selectedId: id, selectionSource: id ? source : null }),
      hover: (id) => set({ hoveredId: id }),
      toggleCrop: (crop) =>
        set((s) => {
          const visibleCrops = s.visibleCrops.includes(crop)
            ? s.visibleCrops.filter((c) => c !== crop)
            : [...s.visibleCrops, crop];
          // A field hidden by the filter cannot stay selected.
          const selected = s.fields.find((f) => f.id === s.selectedId);
          const keepSelection = selected ? visibleCrops.includes(selected.crop) : false;
          return keepSelection ? { visibleCrops } : { visibleCrops, selectedId: null, selectionSource: null };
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
      reset: () => set({ fields: SEED_FIELDS, ...INITIAL_UI }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      // Hydrated explicitly after mount (see FieldMapLoader): the static export renders
      // without localStorage, so automatic hydration would make server and client HTML differ.
      skipHydration: true,
      storage: createJSONStorage(() => localStorage),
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

import { z } from "zod";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { CROPS, fieldSchema, type Crop, type Field } from "@/lib/field";
import { SEED_FIELDS } from "@/lib/seed";

export const STORAGE_KEY = "field-map-demo/fields";

type FieldPatch = Partial<Pick<Field, "name" | "crop" | "cadastralNumber" | "geometry">>;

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

  addField(field: Field): void;
  updateField(id: string, patch: FieldPatch): void;
  removeField(id: string): void;
  select(id: string | null, source?: SelectionSource): void;
  hover(id: string | null): void;
  toggleCrop(crop: Crop): void;
  reset(): void;
}

const INITIAL_UI = {
  selectedId: null,
  selectionSource: null,
  hoveredId: null,
  visibleCrops: [...CROPS],
} satisfies Partial<FieldsState>;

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

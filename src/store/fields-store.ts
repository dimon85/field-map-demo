import { z } from "zod";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { fieldSchema, type Field } from "@/lib/field";
import { SEED_FIELDS } from "@/lib/seed";

export const STORAGE_KEY = "field-map-demo/fields";

type FieldPatch = Partial<Pick<Field, "name" | "crop" | "cadastralNumber" | "geometry">>;

interface FieldsState {
  fields: Field[];
  selectedId: string | null;
  addField(field: Field): void;
  updateField(id: string, patch: FieldPatch): void;
  removeField(id: string): void;
  select(id: string | null): void;
  reset(): void;
}

const persistedSchema = z.object({ fields: z.array(fieldSchema) });

export const useFieldsStore = create<FieldsState>()(
  persist(
    (set) => ({
      fields: SEED_FIELDS,
      selectedId: null,
      addField: (field) => set((s) => ({ fields: [...s.fields, field] })),
      updateField: (id, patch) =>
        set((s) => ({ fields: s.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)) })),
      removeField: (id) =>
        set((s) => ({
          fields: s.fields.filter((f) => f.id !== id),
          selectedId: s.selectedId === id ? null : s.selectedId,
        })),
      select: (id) => set({ selectedId: id }),
      reset: () => set({ fields: SEED_FIELDS, selectedId: null }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      // Hydrated explicitly after mount (see FieldMapLoader): the static export renders
      // without localStorage, so automatic hydration would make server and client HTML differ.
      skipHydration: true,
      storage: createJSONStorage(() => localStorage),
      // Only data is persisted; selection is per session.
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

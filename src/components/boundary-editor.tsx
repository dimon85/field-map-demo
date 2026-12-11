"use client";

import { areaHa, sameBoundary } from "@/lib/geometry";
import type { Field } from "@/lib/field";
import { useFieldsStore } from "@/store/fields-store";

/** Right-panel content while a field's boundary is edited on the map. */
export function BoundaryEditor({ field }: { field: Field }) {
  const editDraft = useFieldsStore((s) => s.editDraft);
  const editErrors = useFieldsStore((s) => s.editErrors);
  const finishEditing = useFieldsStore((s) => s.finishEditing);
  const cancelEditing = useFieldsStore((s) => s.cancelEditing);
  const before = areaHa(field.geometry);
  const now = editDraft ? areaHa(editDraft) : before;
  const changed = editDraft !== null && !sameBoundary(editDraft, field.geometry);

  return (
    <aside
      aria-label={`Edit boundary of ${field.name}`}
      className="flex w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-gray-200 bg-gray-50 p-4"
    >
      <div>
        <h2 className="text-lg font-semibold">{field.name}</h2>
        <p className="text-sm text-gray-500">Editing boundary</p>
      </div>

      <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
        <li>Drag a white corner to move it.</li>
        <li>Drag a blue midpoint to add a corner.</li>
        <li>Right-click a corner to delete it.</li>
        <li>Esc cancels.</li>
      </ul>

      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm tabular-nums">
        <dt className="text-gray-500">Saved area</dt>
        <dd>{before.toFixed(2)} ha</dd>
        <dt className="text-gray-500">New area</dt>
        <dd data-testid="draft-area">{now.toFixed(2)} ha</dd>
      </dl>

      {editErrors.length > 0 && (
        <ul role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {editErrors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={finishEditing}
          disabled={!changed}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-default disabled:opacity-50"
        >
          Save boundary
        </button>
        <button
          type="button"
          onClick={cancelEditing}
          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
        >
          Cancel
        </button>
      </div>
    </aside>
  );
}

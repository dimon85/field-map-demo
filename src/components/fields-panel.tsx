"use client";

import { useMemo } from "react";
import { generateFields } from "@/lib/generate-fields";
import { totalAreaHa, visibleFields } from "@/lib/visible-fields";
import { useFieldsStore } from "@/store/fields-store";
import { CropFilter } from "./crop-filter";
import { ConfirmDialog } from "./confirm-dialog";
import { FieldTable } from "./field-table";

export const FIELDS_PANEL_ID = "fields-panel";
const TEST_BATCH = 1000;

export function FieldsPanel() {
  const fields = useFieldsStore((s) => s.fields);
  const visibleCrops = useFieldsStore((s) => s.visibleCrops);
  const reset = useFieldsStore((s) => s.reset);
  const addFields = useFieldsStore((s) => s.addFields);
  const panelOpen = useFieldsStore((s) => s.panelOpen);
  const hydrated = useFieldsStore((s) => s.hydrated);
  const visible = useMemo(() => visibleFields(fields, visibleCrops), [fields, visibleCrops]);

  if (!panelOpen) return null;
  return (
    <aside
      id={FIELDS_PANEL_ID}
      aria-label="Fields"
      className="flex w-80 shrink-0 flex-col gap-4 overflow-y-auto border-r border-gray-200 bg-gray-50 p-4">
      {!hydrated ? (
        <PanelSkeleton />
      ) : (
        <>
          <p className="text-sm text-gray-600" aria-live="polite">
            {visible.length} of {fields.length} fields · {totalAreaHa(visible).toFixed(1)} ha
          </p>
          <CropFilter />
          {/* Only the rows scroll: the summary, filter and buttons below stay in view. */}
          <div
            role="region"
            aria-label="Fields table"
            tabIndex={0}
            className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
          >
            <FieldTable />
          </div>
        </>
      )}
      <footer className="mt-auto flex items-center justify-between gap-2 pt-2">
        <ConfirmDialog
          title="Reset demo data?"
          description="Your fields and changes will be replaced by the three demo fields."
          confirmLabel="Reset"
          onConfirm={reset}
          side="left"
          trigger={
            <button type="button" className="text-sm text-gray-500 underline hover:text-gray-700">
              Reset demo data
            </button>
          }
        />
        <button
          type="button"
          // Load test: how many fields the map, table and storage handle.
          onClick={() => addFields(generateFields(TEST_BATCH, useFieldsStore.getState().fields))}
          className="rounded-md border border-gray-300 bg-white px-2 py-1 text-sm text-gray-700 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
        >
          +{TEST_BATCH} test fields
        </button>
      </footer>
    </aside>
  );
}

/** Shown until saved fields are read, so demo fields do not flash before the user's own. */
function PanelSkeleton() {
  const bar = "rounded bg-gray-200";
  return (
    <div role="status" aria-label="Loading fields" className="flex animate-pulse flex-col gap-4">
      <div className={`h-4 w-40 ${bar}`} />
      <div className="flex flex-wrap gap-2">
        {[16, 14, 20, 12, 14].map((w, i) => (
          <div key={i} className="h-7 rounded-full bg-gray-200" style={{ width: `${w * 0.25}rem` }} />
        ))}
      </div>
      <div className="flex flex-col gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`h-5 ${bar}`} />
        ))}
      </div>
    </div>
  );
}

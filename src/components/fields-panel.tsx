"use client";

import { useMemo } from "react";
import { totalAreaHa, visibleFields } from "@/lib/visible-fields";
import { useFieldsStore } from "@/store/fields-store";
import { CropFilter } from "./crop-filter";
import { ConfirmDialog } from "./confirm-dialog";
import { FieldTable } from "./field-table";

export const FIELDS_PANEL_ID = "fields-panel";

export function FieldsPanel() {
  const fields = useFieldsStore((s) => s.fields);
  const visibleCrops = useFieldsStore((s) => s.visibleCrops);
  const reset = useFieldsStore((s) => s.reset);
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
          <FieldTable />
        </>
      )}
      <footer className="mt-auto pt-2">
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

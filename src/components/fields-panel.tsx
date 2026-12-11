"use client";

import { useMemo } from "react";
import { totalAreaHa, visibleFields } from "@/lib/visible-fields";
import { useFieldsStore } from "@/store/fields-store";
import { CropFilter } from "./crop-filter";
import { DrawPanel } from "./draw-panel";
import { FieldTable } from "./field-table";

export function FieldsPanel() {
  const fields = useFieldsStore((s) => s.fields);
  const visibleCrops = useFieldsStore((s) => s.visibleCrops);
  const visible = useMemo(() => visibleFields(fields, visibleCrops), [fields, visibleCrops]);

  return (
    <aside className="flex w-80 shrink-0 flex-col gap-4 overflow-y-auto border-r border-gray-200 bg-gray-50 p-4">
      <p className="text-sm text-gray-600" aria-live="polite">
        {visible.length} of {fields.length} fields · {totalAreaHa(visible).toFixed(1)} ha
      </p>
      <DrawPanel />
      <CropFilter />
      <FieldTable />
    </aside>
  );
}

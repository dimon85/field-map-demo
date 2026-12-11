"use client";

import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { useMemo } from "react";
import { CROP_COLORS, type Field } from "@/lib/field";
import { areaHa } from "@/lib/geometry";
import { visibleFields } from "@/lib/visible-fields";
import { useFieldsStore } from "@/store/fields-store";

// Table v9: features, columns and helpers live at module scope so they stay stable.
const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
});
const helper = createColumnHelper<typeof features, Field>();
const columns = helper.columns([
  helper.accessor("name", { header: "Name", sortFn: "alphanumeric" }),
  helper.accessor("crop", { header: "Crop", sortFn: "alphanumeric" }),
  helper.accessor((f) => areaHa(f.geometry), { id: "area", header: "ha" }),
]);

const SORT_LABEL = { asc: "ascending", desc: "descending" } as const;

export function FieldTable() {
  const fields = useFieldsStore((s) => s.fields);
  const visibleCrops = useFieldsStore((s) => s.visibleCrops);
  const selectedId = useFieldsStore((s) => s.selectedId);
  const hoveredId = useFieldsStore((s) => s.hoveredId);
  const select = useFieldsStore((s) => s.select);
  const hover = useFieldsStore((s) => s.hover);

  // A new array on every render would rebuild the row models each time.
  const data = useMemo(() => visibleFields(fields, visibleCrops), [fields, visibleCrops]);
  const table = useTable({ features, columns, data, getRowId: (f) => f.id });

  return (
    <table className="w-full border-collapse text-sm">
      {/* Sticky, so the column headers stay visible while the rows scroll. A shadow, not a
          border: borders of sticky cells scroll away in a collapsed table. */}
      <thead className="sticky top-0 z-10 bg-gray-50 shadow-[0_1px_0_var(--color-gray-200)]">
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id} className="border-b border-gray-200">
            {group.headers.map((header) => {
              const sorted = header.column.getIsSorted();
              const numeric = header.column.id === "area";
              return (
                <th
                  key={header.id}
                  aria-sort={sorted ? SORT_LABEL[sorted] : "none"}
                  className={`px-1 py-1.5 font-medium ${numeric ? "text-right" : "text-left"}`}
                >
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 rounded hover:text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <table.FlexRender header={header} />
                    <span aria-hidden className="w-3 text-gray-400">
                      {sorted === "asc" ? "▲" : sorted === "desc" ? "▼" : ""}
                    </span>
                  </button>
                </th>
              );
            })}
          </tr>
        ))}
      </thead>
      <tbody>
        {table.getRowModel().rows.map((row) => {
          const field = row.original;
          const selected = field.id === selectedId;
          return (
            <tr
              key={row.id}
              onClick={() => select(field.id, "table")}
              onMouseEnter={() => hover(field.id)}
              onMouseLeave={() => hover(null)}
              className={`cursor-pointer border-b border-gray-100 ${
                selected ? "bg-blue-100" : field.id === hoveredId ? "bg-gray-100" : ""
              }`}
            >
              <td className="px-1 py-1.5">
                {/* The button makes rows reachable by keyboard; the row click is a mouse shortcut. */}
                <button
                  type="button"
                  aria-pressed={selected}
                  className="rounded text-left focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
                  onFocus={() => hover(field.id)}
                  onBlur={() => hover(null)}
                >
                  {field.name}
                </button>
              </td>
              <td className="px-1 py-1.5">
                <span
                  aria-hidden
                  className="mr-1.5 inline-block size-2.5 rounded-sm"
                  style={{ background: CROP_COLORS[field.crop] }}
                />
                {field.crop}
              </td>
              <td className="px-1 py-1.5 text-right tabular-nums">
                {areaHa(field.geometry).toFixed(1)}
              </td>
            </tr>
          );
        })}
        {data.length === 0 && (
          <tr>
            <td colSpan={3} className="px-1 py-3 text-gray-500">
              {fields.length === 0
                ? "No fields yet. Use “Add field” to draw the first one."
                : "No fields match the filter."}
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

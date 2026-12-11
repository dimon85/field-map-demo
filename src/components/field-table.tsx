"use client";

import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { memo, useMemo, useRef } from "react";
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

/** One line of text with padding and border; rows with a wrapped name are measured. */
const ROW_HEIGHT_ESTIMATE = 33;
/** Rows rendered beyond each edge of the view, so fast scrolling does not show gaps. */
const OVERSCAN = 10;

export function FieldTable() {
  const fields = useFieldsStore((s) => s.fields);
  const visibleCrops = useFieldsStore((s) => s.visibleCrops);

  // A new array on every render would rebuild the row models each time.
  const data = useMemo(() => visibleFields(fields, visibleCrops), [fields, visibleCrops]);
  const table = useTable({ features, columns, data, getRowId: (f) => f.id });
  const rows = table.getRowModel().rows;

  // Only the rows in view (plus overscan) are in the DOM; spacer rows keep the scroll height.
  const scrollRef = useRef<HTMLDivElement>(null);
  // React Compiler is not enabled here, and FieldRow only receives measureElement, which is created
  // once per virtualizer, so the memoised rows never hold a stale function.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT_ESTIMATE,
    overscan: OVERSCAN,
    getItemKey: (index) => rows[index].id,
  });
  const items = virtualizer.getVirtualItems();
  const spaceBefore = items[0]?.start ?? 0;
  const spaceAfter = items.length > 0 ? virtualizer.getTotalSize() - items[items.length - 1].end : 0;

  return (
    // Only the rows scroll: the summary, filter and buttons around the table stay in view.
    <div
      ref={scrollRef}
      role="region"
      aria-label="Fields table"
      tabIndex={0}
      className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
    >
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
        {spaceBefore > 0 && <Spacer height={spaceBefore} />}
        {items.map((item) => (
          <FieldRow
            key={item.key}
            field={rows[item.index].original}
            index={item.index}
            measureRef={virtualizer.measureElement}
          />
        ))}
        {spaceAfter > 0 && <Spacer height={spaceAfter} />}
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
    </div>
  );
}

function Spacer({ height }: { height: number }) {
  return (
    <tr aria-hidden style={{ height }}>
      <td colSpan={3} className="p-0" />
    </tr>
  );
}

/**
 * One row. It reads only its own hover and selection, and memo skips it while its field is the
 * same object: hovering re-renders the two rows involved, not the whole table.
 */
const FieldRow = memo(function FieldRow({
  field,
  index,
  measureRef,
}: {
  field: Field;
  index: number;
  measureRef: (row: HTMLTableRowElement | null) => void;
}) {
  const selected = useFieldsStore((s) => s.selectedId === field.id);
  const hovered = useFieldsStore((s) => s.hoveredId === field.id);
  const select = useFieldsStore((s) => s.select);
  const hover = useFieldsStore((s) => s.hover);

  return (
    <tr
      ref={measureRef}
      data-index={index}
      onClick={() => select(field.id, "table")}
      onMouseEnter={() => hover(field.id)}
      onMouseLeave={() => hover(null)}
      className={`cursor-pointer border-b border-gray-100 ${
        selected ? "bg-blue-100" : hovered ? "bg-gray-100" : ""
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
      <td className="px-1 py-1.5 text-right tabular-nums">{areaHa(field.geometry).toFixed(1)}</td>
    </tr>
  );
});

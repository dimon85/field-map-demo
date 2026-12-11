"use client";

import { useFieldsStore } from "@/store/fields-store";
import { FIELDS_PANEL_ID } from "./fields-panel";

const iconButton =
  "rounded-md p-1.5 text-gray-600 hover:bg-gray-100 hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none";

export function AppHeader() {
  const mode = useFieldsStore((s) => s.mode);
  const panelOpen = useFieldsStore((s) => s.panelOpen);
  const togglePanel = useFieldsStore((s) => s.togglePanel);
  const startDrawing = useFieldsStore((s) => s.startDrawing);
  const cancelDrawing = useFieldsStore((s) => s.cancelDrawing);

  return (
    <header className="flex items-center gap-3 border-b border-gray-200 bg-white px-3 py-2">
      <button
        type="button"
        onClick={togglePanel}
        aria-expanded={panelOpen}
        aria-controls={FIELDS_PANEL_ID}
        aria-label={panelOpen ? "Hide fields panel" : "Show fields panel"}
        className={iconButton}
      >
        <svg aria-hidden viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
          <path d="M7.5 3.5v13" />
        </svg>
      </button>

      <div className="flex items-center gap-2">
        <svg aria-hidden viewBox="0 0 24 24" className="size-6 text-green-600" fill="currentColor">
          <path d="M5 21c0-8 5-14 15-16-1 9-6 15-13 15H5zm2-2c3-3 6-6 9-11-4 3-7 7-9 11z" />
        </svg>
        <h1 className="text-base font-semibold">Field map</h1>
        <span className="hidden text-sm text-gray-500 sm:inline">Farm fields on satellite imagery</span>
      </div>

      <div className="ml-auto">
        {mode === "draw" ? (
          <button
            type="button"
            onClick={cancelDrawing}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
          >
            Cancel drawing
          </button>
        ) : (
          <button
            type="button"
            onClick={startDrawing}
            // A boundary edit must be saved or cancelled first.
            disabled={mode === "edit"}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-default disabled:opacity-50"
          >
            + Add field
          </button>
        )}
      </div>
    </header>
  );
}

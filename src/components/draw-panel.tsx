"use client";

import { useFieldsStore } from "@/store/fields-store";

export function DrawPanel() {
  const mode = useFieldsStore((s) => s.mode);
  const drawErrors = useFieldsStore((s) => s.drawErrors);
  const startDrawing = useFieldsStore((s) => s.startDrawing);
  const cancelDrawing = useFieldsStore((s) => s.cancelDrawing);

  return (
    <div className="flex flex-col gap-2">
      {mode === "edit" ? null : mode === "view" ? (
        <button
          type="button"
          onClick={startDrawing}
          className="self-start rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          + Draw field
        </button>
      ) : (
        <>
          <p className="text-sm text-gray-700">
            Click on the map to add corners, click the first corner to close. Esc cancels.
          </p>
          <button
            type="button"
            onClick={cancelDrawing}
            className="self-start rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
          >
            Cancel drawing
          </button>
        </>
      )}
      {drawErrors.length > 0 && (
        <ul role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {drawErrors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

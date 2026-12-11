"use client";

import { useFieldsStore } from "@/store/fields-store";

/**
 * Drawing instructions and errors, floating over the top of the map. On the map rather than in
 * the side panel, so they stay visible when the panel is hidden.
 */
export function DrawHint() {
  const mode = useFieldsStore((s) => s.mode);
  const drawErrors = useFieldsStore((s) => s.drawErrors);
  if (mode !== "draw") return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex flex-col items-center gap-2 px-4">
      <p className="rounded-full bg-gray-900/80 px-4 py-1.5 text-sm text-white shadow">
        Click to add corners, click the first corner to close. Esc cancels.
      </p>
      {drawErrors.length > 0 && (
        <ul role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 shadow">
          {drawErrors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

"use client";

import { useFieldsStore } from "@/store/fields-store";

/** Shown while saves do not fit in localStorage; disappears after the next save that fits. */
export function StorageWarning() {
  const storageFull = useFieldsStore((s) => s.storageFull);
  if (!storageFull) return null;
  return (
    <div role="alert" className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
      Too many fields to save in this browser. Changes stay until you close or reload the page.
    </div>
  );
}

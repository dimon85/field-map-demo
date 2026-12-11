"use client";

import { CROPS, CROP_COLORS } from "@/lib/field";
import { useFieldsStore } from "@/store/fields-store";

export function CropFilter() {
  const fields = useFieldsStore((s) => s.fields);
  const visibleCrops = useFieldsStore((s) => s.visibleCrops);
  const toggleCrop = useFieldsStore((s) => s.toggleCrop);

  return (
    <fieldset className="flex flex-wrap gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">Crops</legend>
      {CROPS.map((crop) => {
        const count = fields.filter((f) => f.crop === crop).length;
        return (
          <label
            key={crop}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-gray-300 bg-white px-2.5 py-0.5 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-500"
          >
            <input
              type="checkbox"
              className="accent-blue-600"
              checked={visibleCrops.includes(crop)}
              onChange={() => toggleCrop(crop)}
            />
            <span
              aria-hidden
              className="size-2.5 rounded-sm"
              style={{ background: CROP_COLORS[crop] }}
            />
            {crop}
            <span className="text-gray-500">{count}</span>
          </label>
        );
      })}
    </fieldset>
  );
}

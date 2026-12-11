"use client";

import * as Select from "@radix-ui/react-select";
import { CROPS, CROP_COLORS, type Crop } from "@/lib/field";

interface Props {
  id: string;
  value: Crop;
  onChange(crop: Crop): void;
  onBlur(): void;
}

export function CropSelect({ id, value, onChange, onBlur }: Props) {
  return (
    <Select.Root value={value} onValueChange={(v) => onChange(v as Crop)}>
      <Select.Trigger
        id={id}
        onBlur={onBlur}
        className="inline-flex items-center justify-between rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
      >
        <Select.Value />
        <Select.Icon className="text-gray-500">▾</Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={4}
          className="z-50 min-w-(--radix-select-trigger-width) rounded-md border border-gray-200 bg-white p-1 shadow-lg"
        >
          <Select.Viewport>
            {CROPS.map((crop) => (
              <Select.Item
                key={crop}
                value={crop}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm outline-none data-highlighted:bg-blue-50"
              >
                <span
                  aria-hidden
                  className="size-2.5 rounded-sm"
                  style={{ background: CROP_COLORS[crop] }}
                />
                <Select.ItemText>{crop}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

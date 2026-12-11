import type { Crop, Field } from "./field";
import { areaHa } from "./geometry";

export function visibleFields(fields: Field[], crops: Crop[]): Field[] {
  return fields.filter((f) => crops.includes(f.crop));
}

export function totalAreaHa(fields: Field[]): number {
  return fields.reduce((sum, f) => sum + areaHa(f.geometry), 0);
}

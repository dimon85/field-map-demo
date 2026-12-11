import type { Feature, FeatureCollection } from "geojson";
import bbox from "@turf/bbox";
import type { Crop, Field, FieldPolygon } from "@/lib/field";
import { areaHa } from "@/lib/geometry";

export interface FieldFeatureProps {
  fieldId: string;
  crop: Crop;
  /** Two-line map label: name and area. */
  label: string;
}

/** Turns store fields into the GeoJSON the map layers read. */
export function toFeatureCollection(
  fields: Field[],
): FeatureCollection<FieldPolygon, FieldFeatureProps> {
  return {
    type: "FeatureCollection",
    features: fields.map(
      (f): Feature<FieldPolygon, FieldFeatureProps> => ({
        type: "Feature",
        geometry: f.geometry,
        properties: {
          fieldId: f.id,
          crop: f.crop,
          label: `${f.name}\n${areaHa(f.geometry).toFixed(1)} ha`,
        },
      }),
    ),
  };
}

/** [west, south, east, north] around all fields, or null when there are none. */
export function fieldsBounds(fields: Field[]): [number, number, number, number] | null {
  if (fields.length === 0) return null;
  const [west, south, east, north] = bbox(toFeatureCollection(fields));
  return [west, south, east, north];
}

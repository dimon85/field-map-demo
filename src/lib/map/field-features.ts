import type { Feature, FeatureCollection, Point } from "geojson";
import bbox from "@turf/bbox";
import polylabel from "polylabel";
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

/** Label position precision, in degrees: about 1 m. polylabel's default (1.0) is ~70 km. */
const LABEL_PRECISION_DEGREES = 1e-5;

/**
 * One label point per field. A symbol layer on the polygons themselves places a label in every
 * map tile the field crosses, so a field could show its name twice. polylabel finds the point
 * inside the shape farthest from its edges, which also suits L-shaped and concave fields.
 */
export function toLabelPoints(fields: Field[]): FeatureCollection<Point, FieldFeatureProps> {
  const polygons = toFeatureCollection(fields);
  return {
    type: "FeatureCollection",
    features: polygons.features.map((f) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [...polylabel(f.geometry.coordinates, LABEL_PRECISION_DEGREES)],
      },
      properties: f.properties,
    })),
  };
}

/** [west, south, east, north] around all fields, or null when there are none. */
export function fieldsBounds(fields: Field[]): [number, number, number, number] | null {
  if (fields.length === 0) return null;
  const [west, south, east, north] = bbox(toFeatureCollection(fields));
  return [west, south, east, north];
}

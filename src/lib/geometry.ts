import area from "@turf/area";
import { featureCollection, polygon } from "@turf/helpers";
import intersect from "@turf/intersect";
import kinks from "@turf/kinks";
import type { Field, FieldPolygon } from "./field";

export const MIN_AREA_M2 = 1_000; // 0.1 ha
// Real fields are at most a few hundred hectares; anything this big is a drawing mistake.
export const MAX_AREA_HA = 10_000;
// Shared borders are fine; floating-point noise along them is not an overlap.
const OVERLAP_TOLERANCE_M2 = 1;

export function areaHa(geometry: FieldPolygon): number {
  return area(geometry) / 10_000;
}

export type GeometryIssue =
  | { kind: "self-intersection" }
  | { kind: "too-small"; areaHa: number }
  | { kind: "too-large"; areaHa: number }
  | { kind: "overlap"; fieldId: string; fieldName: string; areaHa: number };

/** Checks a candidate boundary against the spec rules and the other fields. */
export function validateGeometry(geometry: FieldPolygon, others: Field[]): GeometryIssue[] {
  const candidate = polygon(geometry.coordinates);

  // Area and overlap are meaningless for a self-crossing shape, so stop here.
  if (kinks(candidate).features.length > 0) return [{ kind: "self-intersection" }];

  const issues: GeometryIssue[] = [];
  const ha = areaHa(geometry);
  if (ha * 10_000 < MIN_AREA_M2) issues.push({ kind: "too-small", areaHa: ha });
  if (ha > MAX_AREA_HA) issues.push({ kind: "too-large", areaHa: ha });

  for (const other of others) {
    const overlap = intersect(featureCollection([candidate, polygon(other.geometry.coordinates)]));
    if (!overlap) continue;
    const overlapM2 = area(overlap);
    if (overlapM2 > OVERLAP_TOLERANCE_M2) {
      issues.push({
        kind: "overlap",
        fieldId: other.id,
        fieldName: other.name,
        areaHa: overlapM2 / 10_000,
      });
    }
  }
  return issues;
}

export function describeIssue(issue: GeometryIssue): string {
  switch (issue.kind) {
    case "self-intersection":
      return "The border crosses itself.";
    case "too-small":
      return `Too small: ${issue.areaHa.toFixed(2)} ha, minimum is ${MIN_AREA_M2 / 10_000} ha.`;
    case "too-large":
      return `Too large: ${Math.round(issue.areaHa)} ha, maximum is ${MAX_AREA_HA} ha.`;
    case "overlap":
      return `Overlaps ${issue.fieldName} by ${issue.areaHa.toFixed(2)} ha.`;
  }
}

/** Terra Draw rounds coordinates to 9 decimals; closer than this counts as the same point. */
const SAME_POINT_DEGREES = 1e-8;

/** True when two boundaries have the same corners in the same order. */
export function sameBoundary(a: FieldPolygon, b: FieldPolygon): boolean {
  const [ringA] = a.coordinates;
  const [ringB] = b.coordinates;
  return (
    ringA.length === ringB.length &&
    ringA.every(
      ([lng, lat], i) =>
        Math.abs(lng - ringB[i][0]) < SAME_POINT_DEGREES &&
        Math.abs(lat - ringB[i][1]) < SAME_POINT_DEGREES,
    )
  );
}

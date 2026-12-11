# Spec

What to build, in which order, and how to tell each slice is done. Why and for whom: [intent.md](intent.md).

## Data model

```ts
type Crop = "wheat" | "corn" | "sunflower" | "soy" | "fallow";

interface Field {
  id: string;        // UUID v4
  name: string;      // 1–60 characters, trimmed
  crop: Crop;
  cadastralNumber?: string; // optional, "0000000000:00:000:0000"
  geometry: Polygon; // GeoJSON, WGS84, one outer ring, no holes
}
```

- Coordinates are `[longitude, latitude]` in WGS84 (EPSG:4326). The schema checks the ranges, which catches swapped pairs.
- `cadastralNumber` links a field to a parcel in the State Land Cadastre (KOATUU : zone : quarter : parcel). Optional, format-checked only; no lookup against the public cadastral map.
- Area is derived from the geometry (Turf), never stored, so it cannot go stale.
- Fields live in a Zustand store persisted to `localStorage`. Stored data is parsed with Zod on load; invalid data is dropped with a console warning and the demo seed is used.
- Seed: three adjacent fields on farmland in Kirovohrad oblast.

## Validation rules

A field geometry is valid when all of these hold:

| Rule | Message |
|---|---|
| The boundary does not cross itself | "The border crosses itself." |
| Area is at least 0.1 ha | "Too small: {area} ha, minimum is 0.1 ha." |
| Area is at most 10 000 ha (real fields are a few hundred; bigger is a drawing mistake) | "Too large: {area} ha, maximum is 10000 ha." |
| It does not overlap another field by more than 1 m² (a shared border is fine) | "Overlaps {name} by {area} ha." |

The rules are plain functions with unit tests; the UI only shows their result.

Field details are unique within the farm (added 2026-12-11 after the user saw two fields named "South-1"):

| Rule | Message |
|---|---|
| No other field has the same name, ignoring case and extra spaces | 'A field named "{name}" already exists' |
| No other field has the same cadastral number; an empty number is never a duplicate | 'Already used by "{name}"' |

Checked when a field is saved, not on load: duplicates stored before this rule stay until one is renamed.

Input limits and clean-up (stored data is parsed with the same schema on load):

| Input | Rule |
|---|---|
| Name | Trimmed; inner runs of spaces (non-breaking included) become one space; 1–60 characters; no line breaks or tabs; the input stops at 60 |
| Cadastral number | Trimmed; blank means none; format 0000000000:00:000:0000; the input stops at 22 characters |
| Coordinates | Finite numbers, longitude −180…180, latitude −90…90 (catches swapped pairs), closed ring of 4 or more positions, at most 1000 corners |

## Slices

Each slice is one PR. "AC" = acceptance criteria; each AC is covered by a test unless marked *manual*.

### PR 5. Field model, validation, store

Stack: Turf, Zod, Zustand.

- AC1: `areaHa(geometry)` returns the area in hectares.
- AC2: `validateGeometry(geometry, others)` returns the issues from the table above, or none.
- AC3: The store can add, update (name, crop, geometry) and remove fields, and selects one field at a time.
- AC4: The store survives a reload; corrupt stored data falls back to the seed.

### PR 6. Map with field layers

Stack: MapLibre GL, react-map-gl, Next.js dynamic import with `ssr: false`.

- AC1: Satellite basemap; fields drawn as polygons coloured by crop, with name and area as labels.
- AC2: The map is loaded on the client only; `pnpm build` (static export) still succeeds.
- AC3: The map opens zoomed to the farm's fields. *manual*
- AC4: Map and tile attribution are visible.

### PR 7. Table, selection, crop filter

Stack: TanStack Table, MapLibre `feature-state`.

- AC1: Table of fields: name, crop, area; sortable by each column.
- AC2: Clicking a row selects the field and moves the map to it; clicking a field on the map selects its row.
- AC3: Hover in either place highlights the same field in both, without rebuilding the map source.
- AC4: Crop filter applies to the map, the table and the total area.

### PR 8. Draw a new field

Stack: terra-draw, Playwright.

- AC1: "Draw field" starts drawing; clicking the first point closes the shape; Esc cancels.
- AC2: A valid shape becomes a new field (default name, crop wheat) and is selected.
- AC3: An invalid shape is rejected with the rule's message; drawing restarts.
- AC4: e2e test draws a valid and an overlapping field in a real browser.

### PR 9. Field form and boundary editing

Stack: React Hook Form, Zod, Radix UI (Select, Dialog).

- AC1: The selected field's name, crop and cadastral number are edited in a form validated by the same Zod schema as storage.
- AC2: "Edit boundary": drag corners, add corners via midpoints, delete a corner; area updates on save.
- AC3: A save that breaks a rule shows the message and keeps the edit open.
- AC4: Deleting a field asks for confirmation (Radix Dialog).
- AC5: Everything works with the keyboard except drawing on the map itself.

Split into PR 9a (form, delete, reset demo data) and PR 9b (boundary editing, AC2–AC3 for geometry).

**Decision (user, 2026-12-11): field details live in a panel on the right of the map.** Tried first: a form under the table (out of view on short screens), then a modal over the left panel (looked mixed up). The user chose a right-hand panel that narrows the map instead of covering it, so the selected field always stays visible; the map re-fits if the field falls out of view. Confirmations open over the panel the action belongs to. Delete uses Radix AlertDialog (focus starts on Cancel).

### PR 10. README with numbers

- AC1: README shows a screenshot, the live link, and the metrics table from `docs/metrics.md`.
- AC2: "Built with an agent" section: findings by source and the most instructive mistakes.
- AC3: Next steps list for everything not built.

## If time is left (in this order)

1. Storybook for the panel components.
2. Recharts: area by crop.
3. TanStack Query + MSW: the store talks to a fake API with latency and errors.

## Third-party resources

- Esri World Imagery tiles (satellite basemap), attribution required.
- OpenFreeMap glyphs for map labels.

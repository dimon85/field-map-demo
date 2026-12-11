"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { setWorkerUrl, type ExpressionSpecification, type Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import Map, {
  AttributionControl,
  Layer,
  NavigationControl,
  Source,
  type MapEvent,
  type MapLayerMouseEvent,
  type MapRef,
  useMap,
} from "react-map-gl/maplibre";
import { cropColor, MAP_STYLE } from "@/lib/map/style";
import { fieldsBounds, toFeatureCollection, toLabelPoints } from "@/lib/map/field-features";
import { useFieldsStore } from "@/store/fields-store";
import { DrawControl, isFinishClick } from "./draw-control";
import { MapSkeleton } from "./map-skeleton";

// See scripts/copy-maplibre-worker.mjs.
setWorkerUrl(`${process.env.NEXT_PUBLIC_BASE_PATH}/maplibre-gl-worker.mjs`);

const SOURCE_ID = "fields";
const FILL_LAYER = "fields-fill";
// Used when the farm has no fields yet.
const FALLBACK_VIEW = { longitude: 32.0, latitude: 48.3, zoom: 12 };

const isSelected: ExpressionSpecification = ["boolean", ["feature-state", "selected"], false];
const isHovered: ExpressionSpecification = ["boolean", ["feature-state", "hover"], false];

/** Exposes how many fields are on screen, so e2e tests can wait for a finished render. */
function markRenderedFields(e: MapEvent) {
  const map = e.target;
  const ids = new Set(
    map.queryRenderedFeatures({ layers: [FILL_LAYER] }).map((f) => f.properties.fieldId),
  );
  map.getContainer().dataset.fieldsRendered = String(ids.size);
}

/** Re-fits the camera if the selected field is not fully on screen. */
function keepSelectedInView(map: MapLibreMap) {
  const { selectedId, fields } = useFieldsStore.getState();
  const field = fields.find((f) => f.id === selectedId);
  const bounds = field && fieldsBounds([field]);
  if (!bounds) return;
  const view = map.getBounds();
  const inView = view.contains([bounds[0], bounds[1]]) && view.contains([bounds[2], bounds[3]]);
  if (!inView) map.fitBounds(bounds, { padding: 60, maxZoom: 15, duration: 400 });
}

function fieldIdAt(e: MapLayerMouseEvent): string | null {
  return (e.features?.[0]?.properties?.fieldId as string | undefined) ?? null;
}

export default function FieldMap() {
  const mapRef = useRef<MapRef>(null);
  const fields = useFieldsStore((s) => s.fields);
  const visibleCrops = useFieldsStore((s) => s.visibleCrops);
  const selectedId = useFieldsStore((s) => s.selectedId);
  const selectionSource = useFieldsStore((s) => s.selectionSource);
  const select = useFieldsStore((s) => s.select);
  const hover = useFieldsStore((s) => s.hover);

  // Terra Draw adds its own layers, which MapLibre refuses before the style has loaded. In a
  // background tab animation frames pause, so the style can finish long after this mounts.
  const [styleLoaded, setStyleLoaded] = useState(false);
  const data = useMemo(() => toFeatureCollection(fields), [fields]);
  const labels = useMemo(() => toLabelPoints(fields), [fields]);
  // The filter is a layer expression: toggling a crop does not rebuild the source.
  const mode = useFieldsStore((s) => s.mode);
  // While a boundary is edited, Terra Draw shows the editable copy; hide the saved shape under it.
  const editingId = mode === "edit" ? selectedId : null;
  const cropFilter = useMemo<ExpressionSpecification>(() => {
    const byCrop: ExpressionSpecification = ["in", ["get", "crop"], ["literal", visibleCrops]];
    return editingId ? ["all", byCrop, ["!=", ["get", "fieldId"], editingId]] : byCrop;
  }, [visibleCrops, editingId]);
  // Only the first render decides the initial view; later edits must not move the camera.
  const [initialView] = useState(() => {
    const bounds = fieldsBounds(fields);
    return bounds ? { bounds, fitBoundsOptions: { padding: 60 } } : FALLBACK_VIEW;
  });

  // Bring a field picked in the table into view; a click on the map is already in view.
  useEffect(() => {
    if (!selectedId || selectionSource !== "table") return;
    const field = useFieldsStore.getState().fields.find((f) => f.id === selectedId);
    const bounds = field && fieldsBounds([field]);
    if (bounds) mapRef.current?.fitBounds(bounds, { padding: 120, maxZoom: 15, duration: 600 });
  }, [selectedId, selectionSource]);

  return (
    <div className="relative h-full w-full">
      <Map
        ref={mapRef}
        mapStyle={MAP_STYLE}
        initialViewState={initialView}
        attributionControl={false}
        interactiveLayerIds={[FILL_LAYER]}
        onLoad={(e) => {
          setStyleLoaded(true);
          // Test hooks: e2e tests convert coordinates to screen points; the load test
          // (scripts/stress.mjs) times store updates.
          Object.assign(window, { __fieldMap: e.target, __fieldsStore: useFieldsStore });
        }}
        onIdle={markRenderedFields}
        onResize={(e) => {
          // The details panel narrows the map when a field is selected; keep that field on screen.
          // A table selection starts a fly-to sized for the wider map, so judge after it ends.
          const map = e.target;
          if (map.isMoving()) map.once("moveend", () => keepSelectedInView(map));
          else keepSelectedInView(map);
        }}
        onClick={(e) => {
          // While drawing, clicks belong to Terra Draw; the closing click must not deselect the new field.
          if (useFieldsStore.getState().mode !== "view" || isFinishClick()) return;
          select(fieldIdAt(e), "map");
        }}
        onMouseMove={(e) => {
          if (useFieldsStore.getState().mode !== "view") return;
          const id = fieldIdAt(e);
          if (id === useFieldsStore.getState().hoveredId) return;
          hover(id);
          // Set the cursor directly: a React prop would re-render the map on every hover change.
          e.target.getCanvas().style.cursor = id ? "pointer" : "";
        }}
        onMouseLeave={() => hover(null)}
        style={{ width: "100%", height: "100%" }}
      >
        <AttributionControl compact={false} />
        <NavigationControl position="top-right" showCompass={false} />
        <Source id={SOURCE_ID} type="geojson" data={data} promoteId="fieldId">
          <Layer
            id={FILL_LAYER}
            type="fill"
            filter={cropFilter}
            paint={{
              "fill-color": cropColor,
              "fill-opacity": ["case", isSelected, 0.65, isHovered, 0.5, 0.35],
            }}
          />
          <Layer
            id="fields-outline"
            type="line"
            filter={cropFilter}
            paint={{
              "line-color": ["case", isSelected, "#ffffff", cropColor],
              "line-width": ["case", isSelected, 3, 2],
            }}
          />
        </Source>
        {/* One point per field, so a field crossing a tile edge is not labelled twice. */}
        <Source id="field-labels" type="geojson" data={labels}>
          <Layer
            id="fields-label"
            type="symbol"
            filter={cropFilter}
            layout={{
              "text-field": ["get", "label"],
              "text-font": ["Noto Sans Regular"],
              "text-size": 13,
            }}
            paint={{
              "text-color": "#ffffff",
              "text-halo-color": "#000000",
              "text-halo-width": 1.2,
            }}
          />
        </Source>
        <FeatureStateSync />
        {styleLoaded && <DrawControl />}
      </Map>
      {/* Same skeleton as while the code loads, kept until the first full render. */}
      {!styleLoaded && <MapSkeleton className="absolute inset-0" />}
    </div>
  );
}

/**
 * Mirrors selection and hover into MapLibre feature-state: the GPU restyles one feature and
 * nothing is re-uploaded. A separate component, so hover re-renders this and not the whole map.
 */
function FeatureStateSync() {
  const selectedId = useFieldsStore((s) => s.selectedId);
  const hoveredId = useFieldsStore((s) => s.hoveredId);
  useFeatureState(selectedId, "selected");
  useFeatureState(hoveredId, "hover");
  return null;
}

function useFeatureState(id: string | null, key: "selected" | "hover") {
  const { current: mapRef } = useMap();
  useEffect(() => {
    const map = mapRef?.getMap();
    if (!map || !id || !map.getSource(SOURCE_ID)) return;
    map.setFeatureState({ source: SOURCE_ID, id }, { [key]: true });
    return () => {
      // The source is gone if the map unmounted first.
      if (map.getSource(SOURCE_ID)) map.setFeatureState({ source: SOURCE_ID, id }, { [key]: false });
    };
  }, [mapRef, id, key]);
}

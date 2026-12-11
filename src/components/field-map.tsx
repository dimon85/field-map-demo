"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { setWorkerUrl } from "maplibre-gl";
import { useMemo, useState } from "react";
import Map, {
  AttributionControl,
  Layer,
  NavigationControl,
  Source,
  type MapEvent,
} from "react-map-gl/maplibre";
import { cropColor, MAP_STYLE } from "@/lib/map/style";
import { fieldsBounds, toFeatureCollection } from "@/lib/map/field-features";
import { useFieldsStore } from "@/store/fields-store";

// See scripts/copy-maplibre-worker.mjs.
setWorkerUrl(`${process.env.NEXT_PUBLIC_BASE_PATH}/maplibre-gl-worker.mjs`);

// Used when the farm has no fields yet.
const FALLBACK_VIEW = { longitude: 32.0, latitude: 48.3, zoom: 12 };

/** Exposes how many fields are on screen, so e2e tests can wait for a finished render. */
function markRenderedFields(e: MapEvent) {
  const map = e.target;
  const ids = new Set(
    map.queryRenderedFeatures({ layers: ["fields-fill"] }).map((f) => f.properties.fieldId),
  );
  map.getContainer().dataset.fieldsRendered = String(ids.size);
}

export default function FieldMap() {
  const fields = useFieldsStore((s) => s.fields);
  const data = useMemo(() => toFeatureCollection(fields), [fields]);
  // Only the first render decides the initial view; later edits must not move the camera.
  const [initialView] = useState(() => {
    const bounds = fieldsBounds(fields);
    return bounds ? { bounds, fitBoundsOptions: { padding: 60 } } : FALLBACK_VIEW;
  });

  return (
    <Map
      mapStyle={MAP_STYLE}
      initialViewState={initialView}
      attributionControl={false}
      onIdle={markRenderedFields}
      style={{ width: "100%", height: "100%" }}
    >
      <AttributionControl compact={false} />
      <NavigationControl position="top-right" showCompass={false} />
      <Source id="fields" type="geojson" data={data} promoteId="fieldId">
        <Layer
          id="fields-fill"
          type="fill"
          paint={{ "fill-color": cropColor, "fill-opacity": 0.4 }}
        />
        <Layer
          id="fields-outline"
          type="line"
          paint={{ "line-color": cropColor, "line-width": 2 }}
        />
        <Layer
          id="fields-label"
          type="symbol"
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
    </Map>
  );
}

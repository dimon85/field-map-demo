import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";
import { CROPS, CROP_COLORS } from "@/lib/field";

/** Satellite imagery: fields are easier to recognise than on a street basemap. */
export const MAP_STYLE: StyleSpecification = {
  version: 8,
  // Fonts for labels; the raster basemap has none of its own.
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    satellite: {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
    },
  },
  layers: [{ id: "satellite", type: "raster", source: "satellite" }],
};

export const cropColor = [
  "match",
  ["get", "crop"],
  ...CROPS.flatMap((crop) => [crop, CROP_COLORS[crop]]),
  "#ffffff",
] as unknown as ExpressionSpecification;

"use client";

import { useEffect, useRef } from "react";
import { useMap } from "react-map-gl/maplibre";
import {
  TerraDraw,
  TerraDrawPolygonMode,
  ValidateNotSelfIntersecting,
} from "terra-draw";
import { TerraDrawMapLibreGLAdapter } from "terra-draw-maplibre-gl-adapter";
import { useFieldsStore } from "@/store/fields-store";

/** Time after a finished shape during which map clicks are ignored (see onDrawFinished). */
export const FINISH_CLICK_GUARD_MS = 300;
let lastFinishAt = 0;

/** True right after a shape was closed: that closing click must not also select or deselect. */
export function isFinishClick(): boolean {
  return performance.now() - lastFinishAt < FINISH_CLICK_GUARD_MS;
}

/**
 * Drawing layer. Terra Draw only holds the shape being drawn; a finished shape goes to the
 * store, which validates it and either adds a field or keeps drawing with an error.
 */
export function DrawControl() {
  const { current: mapRef } = useMap();
  const drawRef = useRef<TerraDraw | null>(null);
  const mode = useFieldsStore((s) => s.mode);

  useEffect(() => {
    const map = mapRef?.getMap();
    if (!map) return;

    const draw = new TerraDraw({
      adapter: new TerraDrawMapLibreGLAdapter({ map }),
      modes: [
        new TerraDrawPolygonMode({
          // Block a self-crossing shape while drawing; area and overlap are checked by the store.
          validation: (feature) => ValidateNotSelfIntersecting(feature),
          styles: { fillColor: "#4cc9f0", outlineColor: "#4cc9f0", fillOpacity: 0.25 },
        }),
      ],
    });
    draw.start();

    draw.on("finish", (id) => {
      lastFinishAt = performance.now();
      const feature = draw.getSnapshotFeature(id);
      draw.clear();
      if (feature?.geometry.type !== "Polygon") return;
      useFieldsStore.getState().finishDrawing({
        type: "Polygon",
        coordinates: feature.geometry.coordinates as [[number, number][]],
      });
    });

    drawRef.current = draw;
    return () => {
      draw.stop();
      drawRef.current = null;
    };
  }, [mapRef]);

  useEffect(() => {
    const draw = drawRef.current;
    if (!draw) return;
    if (mode === "draw") {
      draw.setMode("polygon");
      return;
    }
    draw.clear();
    draw.setMode("static");
  }, [mode]);

  // Esc leaves draw mode, wherever the focus is.
  useEffect(() => {
    if (mode !== "draw") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") useFieldsStore.getState().cancelDrawing();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode]);

  return null;
}

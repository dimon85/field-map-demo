"use client";

import { useEffect, useRef } from "react";
import { useMap } from "react-map-gl/maplibre";
import {
  TerraDraw,
  TerraDrawPolygonMode,
  TerraDrawSelectMode,
  ValidateNotSelfIntersecting,
} from "terra-draw";
import { TerraDrawMapLibreGLAdapter } from "terra-draw-maplibre-gl-adapter";
import type { FieldPolygon } from "@/lib/field";
import { useFieldsStore } from "@/store/fields-store";

/** Time after a finished shape during which map clicks are ignored (see onDrawFinished). */
export const FINISH_CLICK_GUARD_MS = 300;
let lastFinishAt = 0;

/** True right after a shape was closed: that closing click must not also select or deselect. */
export function isFinishClick(): boolean {
  return performance.now() - lastFinishAt < FINISH_CLICK_GUARD_MS;
}

const EDIT_COLOR = "#4cc9f0";

/** Terra Draw feature id; the package does not export its own type from the entry point. */
type FeatureId = string | number;

/** Reads a Terra Draw feature as a field polygon, or null if it is not one. */
function toFieldPolygon(draw: TerraDraw, id: FeatureId): FieldPolygon | null {
  const feature = draw.getSnapshotFeature(id);
  if (feature?.geometry.type !== "Polygon") return null;
  return { type: "Polygon", coordinates: feature.geometry.coordinates as [[number, number][]] };
}

/**
 * Drawing and boundary-editing layer. Terra Draw only holds the shape being drawn or edited;
 * the store owns the fields, validates shapes and decides what is saved.
 */
export function DrawControl() {
  const { current: mapRef } = useMap();
  const drawRef = useRef<TerraDraw | null>(null);
  const editIdRef = useRef<FeatureId | null>(null);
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
          styles: { fillColor: EDIT_COLOR, outlineColor: EDIT_COLOR, fillOpacity: 0.25 },
        }),
        // Edit mode: drag a corner, drag a midpoint to add one, right-click a corner to delete it.
        // The shape itself does not move, so a stray drag cannot shift the whole field.
        new TerraDrawSelectMode({
          allowManualDeselection: false,
          flags: {
            polygon: {
              feature: {
                validation: (feature) => ValidateNotSelfIntersecting(feature),
                coordinates: { draggable: true, midpoints: { draggable: true }, deletable: true },
              },
            },
          },
          styles: {
            selectedPolygonColor: EDIT_COLOR,
            selectedPolygonOutlineColor: EDIT_COLOR,
            selectedPolygonFillOpacity: 0.25,
            selectionPointColor: "#ffffff",
            selectionPointOutlineColor: EDIT_COLOR,
            selectionPointWidth: 6,
            midPointColor: EDIT_COLOR,
            midPointOutlineColor: "#ffffff",
          },
        }),
      ],
    });
    draw.start();

    draw.on("finish", (id) => {
      // In edit mode "finish" means a drag ended; the change listener already has the shape.
      if (useFieldsStore.getState().mode !== "draw") return;
      lastFinishAt = performance.now();
      const geometry = toFieldPolygon(draw, id);
      draw.clear();
      if (geometry) useFieldsStore.getState().finishDrawing(geometry);
    });

    // Mirror the edited shape into the store, so the panel shows its area as it changes.
    draw.on("change", (ids) => {
      const editId = editIdRef.current;
      if (!editId || !ids.includes(editId)) return;
      const geometry = toFieldPolygon(draw, editId);
      if (geometry) useFieldsStore.getState().updateEditDraft(geometry);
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
    if (mode === "edit") {
      const { editDraft } = useFieldsStore.getState();
      if (!editDraft) return;
      const id = crypto.randomUUID();
      draw.setMode("select");
      const [result] = draw.addFeatures([
        { id, type: "Feature", geometry: editDraft, properties: { mode: "polygon" } },
      ]);
      if (!result?.valid) {
        console.warn("Cannot edit this boundary", result?.reason);
        useFieldsStore.getState().cancelEditing();
        return;
      }
      draw.selectFeature(id);
      editIdRef.current = id;
      return;
    }
    editIdRef.current = null;
    draw.clear();
    draw.setMode("static");
  }, [mode]);

  // Esc leaves draw or edit mode, wherever the focus is.
  useEffect(() => {
    if (mode === "view") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const store = useFieldsStore.getState();
      if (mode === "draw") store.cancelDrawing();
      else store.cancelEditing();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode]);

  return null;
}

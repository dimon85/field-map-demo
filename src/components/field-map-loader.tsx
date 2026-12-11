"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useFieldsStore } from "@/store/fields-store";
import { MapSkeleton } from "./map-skeleton";

// MapLibre needs a browser (WebGL, window); the static export renders without one.
const FieldMap = dynamic(() => import("./field-map"), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

export function FieldMapLoader() {
  // The store skips automatic hydration so server HTML and first client render match;
  // saved fields are read only after mount.
  useEffect(() => {
    void useFieldsStore.persist.rehydrate();
  }, []);

  return <FieldMap />;
}

"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useFieldsStore } from "@/store/fields-store";

// MapLibre needs a browser (WebGL, window); the static export renders without one.
const FieldMap = dynamic(() => import("./field-map"), {
  ssr: false,
  loading: () => <MapPlaceholder />,
});

function MapPlaceholder() {
  return (
    <div className="flex h-full items-center justify-center bg-gray-100 text-gray-500">
      Loading map…
    </div>
  );
}

export function FieldMapLoader() {
  // The store skips automatic hydration so server HTML and first client render match;
  // saved fields are read only after mount.
  useEffect(() => {
    void useFieldsStore.persist.rehydrate();
  }, []);

  return <FieldMap />;
}

import { AppHeader } from "@/components/app-header";
import { DrawHint } from "@/components/draw-hint";
import { FieldDetails } from "@/components/field-details";
import { FieldMapLoader } from "@/components/field-map-loader";
import { FieldsPanel } from "@/components/fields-panel";
import { StorageWarning } from "@/components/storage-warning";

export default function Home() {
  return (
    <div className="flex h-dvh flex-col">
      <AppHeader />
      <StorageWarning />
      <div className="flex min-h-0 flex-1">
        <FieldsPanel />
        <main className="relative min-w-0 flex-1">
          <FieldMapLoader />
          <DrawHint />
        </main>
        <FieldDetails />
      </div>
    </div>
  );
}

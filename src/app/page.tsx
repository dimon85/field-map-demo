import { FieldDetails } from "@/components/field-details";
import { FieldMapLoader } from "@/components/field-map-loader";
import { FieldsPanel } from "@/components/fields-panel";

export default function Home() {
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-baseline gap-3 border-b border-gray-200 px-4 py-3">
        <h1 className="text-lg font-semibold">Field map demo</h1>
        <p className="text-sm text-gray-500">Farm fields on satellite imagery</p>
      </header>
      <div className="flex min-h-0 flex-1">
        <FieldsPanel />
        <main className="min-w-0 flex-1">
          <FieldMapLoader />
        </main>
        <FieldDetails />
      </div>
    </div>
  );
}

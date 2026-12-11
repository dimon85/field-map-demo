/** Placeholder while the map code, style and first tiles load. */
export function MapSkeleton({ className = "" }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading map"
      className={`flex h-full w-full items-center justify-center bg-gray-200 ${className}`}
    >
      <div aria-hidden className="absolute inset-0 animate-pulse bg-gray-300/50" />
      <span className="relative rounded-full bg-white/80 px-3 py-1 text-sm text-gray-600 shadow-sm">
        Loading map…
      </span>
    </div>
  );
}

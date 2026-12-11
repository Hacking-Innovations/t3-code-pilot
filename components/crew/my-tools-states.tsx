/** My tools header and the S4 loading / error bodies (frame 17). */
import { Skeleton } from "@/components/ui/skeleton";
import { LoadError } from "./load-error";

export function MyToolsHeader({ count }: { count?: number }) {
  return (
    <div className="flex items-end justify-between gap-4 pt-2">
      <h1 className="type-display-2xl md:type-display-3xl">My tools</h1>
      {count !== undefined ? (
        <p className="pb-1 text-lg font-bold text-muted-foreground" aria-live="polite">
          {count} out
        </p>
      ) : null}
    </div>
  );
}

export function MyToolsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading your tools" className="flex flex-col gap-4">
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-3 rounded-xl border-2 border-border p-4">
          <div className="flex justify-between">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-6 w-28 rounded-full" />
          </div>
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-3 w-1/3" />
          <Skeleton className="h-target-lg w-full" />
        </div>
      ))}
    </div>
  );
}

export function MyToolsLoadError({ onRetry }: { onRetry?: () => void }) {
  return (
    <LoadError
      title="Couldn't load your tools"
      description="Pull down to refresh, or try again."
      onRetry={onRetry}
    />
  );
}

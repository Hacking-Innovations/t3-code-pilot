/** Find page header and the S2 loading / error bodies (frame 15). */
import { SearchIcon } from "lucide-react";
import { ToolRowsSkeleton } from "./find-skeleton";
import { LoadError } from "./load-error";

export function FindHeader() {
  return <h1 className="type-display-2xl md:type-display-3xl pt-2">Find a tool</h1>;
}

function DisabledSearch() {
  return (
    <div
      aria-hidden
      className="flex h-14 w-full items-center gap-3 rounded-md border-2 border-input px-4 text-lg text-muted-foreground"
    >
      <SearchIcon className="size-6 text-foreground" /> Search tool name or code
    </div>
  );
}

export function FindLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <DisabledSearch />
      <p className="type-caps pt-2 tracking-[0.12em] text-muted-foreground">Loading tools…</p>
      <ToolRowsSkeleton />
    </div>
  );
}

export function FindLoadError({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <DisabledSearch />
      <LoadError
        title="Tools didn't load"
        description="Something went wrong on our side. Your tools are safe."
        onRetry={onRetry}
      />
      <ToolRowsSkeleton rows={3} />
    </div>
  );
}

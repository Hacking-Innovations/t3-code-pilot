"use client";
import { FindHeader, FindLoadError } from "@/components/crew/find-states";

export default function FindError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <FindHeader />
      <FindLoadError onRetry={retry} />
    </div>
  );
}

"use client";
import { MyToolsHeader, MyToolsLoadError } from "@/components/crew/my-tools-states";

export default function MyToolsError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 md:mx-0">
      <MyToolsHeader />
      <MyToolsLoadError onRetry={retry} />
    </div>
  );
}

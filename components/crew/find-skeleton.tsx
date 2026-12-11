/** S2 loading / error placeholder rows for crew Find. */
import { Skeleton } from "@/components/ui/skeleton";

export function ToolRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <ul aria-hidden className="flex flex-col">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-4 border-b border-border py-4">
          <Skeleton className="h-8 w-[72px]" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-7 w-20 rounded-full" />
        </li>
      ))}
    </ul>
  );
}

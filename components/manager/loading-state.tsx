/** MS1 loading state for manager pages: title + skeleton Table (desktop) / Card list (phone). */
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "./common";

export function ManagerLoading({
  title,
  columns,
  rows = 4,
  search = false,
}: {
  title: string;
  columns: string[];
  rows?: number;
  search?: boolean;
}) {
  return (
    <section className="flex flex-col" aria-busy="true">
      <PageHeader title={title} />
      <p className="sr-only" role="status">
        Loading {title.toLowerCase()}…
      </p>
      <div className="flex flex-col gap-5">
        {search ? <Skeleton className="h-14 w-full rounded-md border-2 border-input bg-background md:max-w-xl" /> : null}
        <div className="hidden overflow-hidden rounded-xl border-2 border-border md:block">
          <div className="flex border-b-2 border-foreground bg-muted">
            {columns.map((column) => (
              <div key={column} className="type-caps flex-1 px-5 py-4 text-muted-foreground">
                {column}
              </div>
            ))}
          </div>
          {Array.from({ length: rows }, (_, row) => (
            <div key={row} className="flex border-b border-border last:border-0">
              {columns.map((column) => (
                <div key={column} className="flex-1 px-5 py-5">
                  <Skeleton className="h-5 w-3/4" />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4 md:hidden">
          {Array.from({ length: Math.min(rows, 3) }, (_, row) => (
            <div key={row} className="flex flex-col gap-3 rounded-xl border-2 border-border p-4">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-5 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

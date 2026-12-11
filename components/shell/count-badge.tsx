import { cn } from "@/lib/utils";

/** Small red count bubble for nav items. Hidden when the count is 0 or unknown. */
export function CountBadge({ count, className }: { count?: number; className?: string }) {
  if (!count) return null;
  return (
    <span
      className={cn(
        "inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-bold text-destructive-foreground tabular-nums",
        className,
      )}
    >
      {count}
      <span className="sr-only"> items</span>
    </span>
  );
}

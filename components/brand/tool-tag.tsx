/**
 * The yellow hang tag that carries a tool code (DS-01 / DS-02 "tool code").
 * Grey when the tool is retired. Owned by the scaffold.
 */
import { cn } from "@/lib/utils";

export interface ToolTagProps {
  code: string;
  retired?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizes = {
  sm: "h-6 gap-1 px-1.5 text-xs",
  md: "h-8 gap-1.5 px-2 text-sm",
  lg: "h-11 gap-2 px-3 text-xl",
} as const;

export function ToolTag({ code, retired = false, size = "md", className }: ToolTagProps) {
  return (
    <span
      data-slot="tool-tag"
      data-retired={retired || undefined}
      className={cn(
        "inline-flex shrink-0 items-center rounded-sm font-mono font-bold whitespace-nowrap",
        retired ? "bg-muted text-foreground" : "bg-primary text-primary-foreground",
        sizes[size],
        className,
      )}
    >
      {/* the hang-tag hole */}
      <span aria-hidden className="size-[0.45em] rounded-full border-[1.5px] border-current" />
      {code}
      {retired ? <span className="sr-only"> (retired)</span> : null}
    </span>
  );
}

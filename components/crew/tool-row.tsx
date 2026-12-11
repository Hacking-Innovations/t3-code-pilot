/**
 * One row of crew Find (frames 05, 06): tool tag, name, status Badge, chevron.
 * Never shows who holds a tool (story 6).
 */
import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { StatusBadge } from "@/components/brand/status-badge";
import { ToolTag } from "@/components/brand/tool-tag";
import type { ToolListItem } from "@/lib/contracts";
import { cn } from "@/lib/utils";

export interface ToolRowProps {
  tool: ToolListItem;
  /** The search text, to underline the matching part of the name. */
  query?: string;
  /** Called for available and checked-out tools. Tools that are with you link to My tools. */
  onPick?: (tool: ToolListItem) => void;
}

/** Underline the first case-insensitive match of `query` in `text`. */
export function highlight(text: string, query = ""): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <span className="underline decoration-2 underline-offset-4">{text.slice(i, i + q.length)}</span>
      {text.slice(i + q.length)}
    </>
  );
}

const rowClass =
  "group flex min-h-[76px] w-full items-center gap-4 rounded-md px-2 py-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent";

export function ToolRow({ tool, query, onPick }: ToolRowProps) {
  const body = (
    <>
      <ToolTag code={tool.code} className="w-[88px] justify-start" />
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <span className="truncate text-lg leading-tight font-bold">{highlight(tool.name, query)}</span>
        <StatusBadge kind={tool.status} />
      </span>
      <ChevronRightIcon aria-hidden className="size-6 shrink-0" />
    </>
  );

  return (
    <li data-slot="tool-row" data-status={tool.status} className="border-b border-border last:border-b-0">
      {tool.status === "with_you" ? (
        <Link href="/my-tools" className={rowClass} aria-label={`${tool.code} ${tool.name}, with you. Open My tools.`}>
          {body}
        </Link>
      ) : (
        <button
          type="button"
          className={cn(rowClass, "cursor-pointer")}
          onClick={() => onPick?.(tool)}
          aria-label={`${tool.code} ${tool.name}, ${tool.status === "available" ? "available" : "checked out"}`}
        >
          {body}
        </button>
      )}
    </li>
  );
}

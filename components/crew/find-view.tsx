"use client";
/**
 * Crew Find (story 2): typed search + pick list, then the check-out sheet
 * (available) or the "Can't check out" sheet (already out).
 */
import { useMemo, useRef, useState } from "react";
import { OfflineBanner, useOnline } from "@/components/brand/offline-banner";
import type { ToolListItem } from "@/lib/contracts";
import { CantCheckoutSheet } from "./cant-checkout-sheet";
import { CheckoutSheet } from "./checkout-sheet";
import { filterTools, formatClock } from "./logic";
import { ToolList } from "./tool-list";
import { ToolSearch } from "./tool-search";

export interface FindViewProps {
  tools: ToolListItem[];
  /** Yard today, `yyyy-MM-dd`. */
  today: string;
  /** When the list was read (ISO), for the offline "as of" note. */
  loadedAt: string;
}

type Picked = { id: string; sheet: "checkout" | "cant"; last: ToolListItem };

export function FindView({ tools, today, loadedAt }: FindViewProps) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Picked | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const online = useOnline();

  const shown = useMemo(() => filterTools(tools, query), [tools, query]);
  const clock = formatClock(loadedAt);

  // Keep the sheet in sync with the freshest status from the server.
  // A tool that vanished from the list (e.g. retired) reads as checked out.
  const current: ToolListItem | null = picked
    ? (tools.find((t) => t.id === picked.id) ?? { ...picked.last, status: "checked_out" })
    : null;

  function pick(tool: ToolListItem) {
    setPicked({ id: tool.id, sheet: tool.status === "available" ? "checkout" : "cant", last: tool });
  }

  function findAnother() {
    setPicked(null);
    setQuery("");
    // Let the sheet close before moving focus back to search.
    setTimeout(() => searchRef.current?.focus(), 0);
  }

  return (
    <div data-slot="find-view" className="flex flex-col gap-4">
      <ToolSearch ref={searchRef} value={query} onChange={setQuery} />
      <OfflineBanner description={`Showing the list from ${clock}. Checking out needs a signal.`} />
      <ToolList
        tools={shown}
        totalCount={tools.length}
        query={query}
        onPick={pick}
        onClearSearch={() => {
          setQuery("");
          searchRef.current?.focus();
        }}
        asOf={online ? undefined : ` (as of ${clock})`}
      />

      <CheckoutSheet
        tool={picked?.sheet === "checkout" ? current : null}
        today={today}
        onOpenChange={(open) => !open && setPicked(null)}
        onFindAnother={findAnother}
      />
      <CantCheckoutSheet
        tool={picked?.sheet === "cant" ? current : null}
        onOpenChange={(open) => !open && setPicked(null)}
        onFindAnother={findAnother}
      />
    </div>
  );
}

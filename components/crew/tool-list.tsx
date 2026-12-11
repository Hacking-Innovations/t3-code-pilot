/**
 * Crew Find list (frames 05, 06, 15): grouped pick list, typed matches, and
 * the "No tool matches" empty state. Filtering is done by the caller.
 */
import { SearchIcon, WrenchIcon, XIcon } from "lucide-react";
import { EmptyState } from "@/components/brand/empty-state";
import { Button } from "@/components/ui/button";
import type { ToolListItem } from "@/lib/contracts";
import { groupTools, matchesLabel } from "./logic";
import { ToolRow } from "./tool-row";

export interface ToolListProps {
  /** Tools already filtered by `query`. */
  tools: ToolListItem[];
  /** Total tools before filtering (0 = nothing set up yet). */
  totalCount: number;
  query: string;
  onPick?: (tool: ToolListItem) => void;
  onClearSearch?: () => void;
  /** " (as of 9:32 AM)" while offline. */
  asOf?: string;
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h2 className="type-caps pt-4 pb-1 tracking-[0.12em] text-muted-foreground">{children}</h2>;
}

export function ToolList({ tools, totalCount, query, onPick, onClearSearch, asOf }: ToolListProps) {
  const q = query.trim();

  if (totalCount === 0) {
    return (
      <EmptyState
        icon={WrenchIcon}
        title="No tools yet"
        description="A manager adds tools to the crib. Check back soon."
      />
    );
  }

  if (q && tools.length === 0) {
    return (
      <EmptyState
        icon={SearchIcon}
        title={`No tool matches “${q}”`}
        description="Check the spelling or try the code on the tool tag, like IW-12."
        action={
          <Button variant="outline" className="mx-auto" onClick={onClearSearch}>
            <XIcon aria-hidden /> Clear search
          </Button>
        }
      />
    );
  }

  if (q) {
    return (
      <section data-slot="tool-list" aria-live="polite">
        <SectionLabel>{matchesLabel(tools.length, q)}</SectionLabel>
        <ul>
          {tools.map((t) => (
            <ToolRow key={t.id} tool={t} query={q} onPick={onPick} />
          ))}
        </ul>
        <p className="border-t border-border pt-3 text-base text-muted-foreground">
          Tap a tool to check it out. Tools that are out can&apos;t be picked.
        </p>
      </section>
    );
  }

  const { available, out } = groupTools(tools);
  return (
    <section data-slot="tool-list">
      {available.length > 0 ? (
        <>
          <SectionLabel>
            Available · {available.length}
            {asOf}
          </SectionLabel>
          <ul>
            {available.map((t) => (
              <ToolRow key={t.id} tool={t} onPick={onPick} />
            ))}
          </ul>
        </>
      ) : null}
      {out.length > 0 ? (
        <>
          <SectionLabel>Out right now · {out.length}</SectionLabel>
          <ul>
            {out.map((t) => (
              <ToolRow key={t.id} tool={t} onPick={onPick} />
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

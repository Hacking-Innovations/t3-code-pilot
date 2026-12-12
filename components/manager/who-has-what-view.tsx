"use client";
/**
 * Who has what (story 7; frames M02, M03, P01 and the MS1 states).
 * Rows come from the server (v_who_has_what, after requireManager()); the
 * search is a client-side filter over those rows.
 */
import { BoxIcon, SearchIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/brand/empty-state";
import { OfflineBanner } from "@/components/brand/offline-banner";
import { Button } from "@/components/ui/button";
import { Pill } from "./common";
import { OpenCheckoutCards, WhoHasWhatTable } from "./open-checkout-list";
import { SearchField, matchesQuery } from "./search-field";
import type { OpenCheckoutRow } from "./types";

export function WhoHasWhatView({
  rows,
  today,
  timeZone,
  loadedAt,
  initialQuery = "",
}: {
  rows: OpenCheckoutRow[];
  today: string;
  timeZone: string;
  /** "9:32 AM": when the server loaded the list (offline banner copy). */
  loadedAt: string;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={BoxIcon}
        title="Every tool is on the shelf"
        description="Nothing is checked out right now. Checkouts show up here as soon as they happen."
      />
    );
  }

  const overdue = rows.filter((row) => row.daysLate > 0).length;
  const people = new Set(rows.map((row) => row.personId)).size;
  const peopleWord = `${people} ${people === 1 ? "person" : "people"}`;
  const shown = rows.filter((row) => matchesQuery(query, row.toolCode, row.toolName, row.personName));
  const trimmed = query.trim();

  return (
    <div className="flex flex-col gap-5">
      <OfflineBanner description={`Showing the list from ${loadedAt}. It may be out of date.`} />
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <SearchField
          value={query}
          onChange={setQuery}
          label="Search by tool or crew name"
          placeholder="Search by tool or crew name"
        />
        <p className="flex flex-wrap items-center gap-3 text-base text-muted-foreground md:text-lg" aria-live="polite">
          {overdue > 0 ? (
            <Pill icon={TriangleAlertIcon} tone="danger" size="md" className="text-base">
              {overdue} overdue
            </Pill>
          ) : null}
          <span className="hidden md:inline">
            {rows.length} {rows.length === 1 ? "tool" : "tools"} out · {peopleWord}
          </span>
          <span className="md:hidden">
            {rows.length} out · {peopleWord}
          </span>
        </p>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={SearchIcon}
          title={`No tools or crew match “${trimmed}”`}
          description="Try a tool code like PT-04 or a name like Sam."
          action={
            <Button variant="outline" onClick={() => setQuery("")}>
              <XIcon aria-hidden /> Clear search
            </Button>
          }
        />
      ) : (
        <>
          <WhoHasWhatTable rows={shown} today={today} timeZone={timeZone} />
          <OpenCheckoutCards rows={shown} today={today} showOverdueLabel />
          {trimmed ? (
            <p className="text-base text-muted-foreground">
              {shown.length} of {rows.length} shown · filtered by “{trimmed}”
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

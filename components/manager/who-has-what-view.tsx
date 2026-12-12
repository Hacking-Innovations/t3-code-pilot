"use client";
/**
 * Who has what (story 7; frames M02, M03, P01 and the MS1 states).
 * Rows come from the server (v_who_has_what, after requireManager()); the
 * crew and search filters run locally over those rows.
 */
import { BoxIcon, SearchIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { EmptyState } from "@/components/brand/empty-state";
import { OfflineBanner } from "@/components/brand/offline-banner";
import { Button } from "@/components/ui/button";
import { Pill } from "./common";
import { OpenCheckoutCards, WhoHasWhatTable } from "./open-checkout-list";
import { SearchField, matchesQuery } from "./search-field";
import type { OpenCheckoutRow } from "./types";

function changeCrew(personId: string) {
  const url = new URL(window.location.href);
  if (personId) url.searchParams.set("crew", personId);
  else url.searchParams.delete("crew");
  window.history.replaceState(null, "", url);
}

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
  const requestedCrew = useSearchParams().get("crew") ?? "";

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={BoxIcon}
        title="Every tool is on the shelf"
        description="Nothing is checked out right now. Checkouts show up here as soon as they happen."
      />
    );
  }

  const crew = new Map(rows.map((row) => [row.personId, row.personName]));
  const crewId = crew.has(requestedCrew) ? requestedCrew : "";
  const checkouts = crewId ? rows.filter((row) => row.personId === crewId) : rows;
  const overdue = checkouts.filter((row) => row.daysLate > 0).length;
  const people = crewId ? 1 : crew.size;
  const peopleWord = `${people} ${people === 1 ? "person" : "people"}`;
  const shown = checkouts.filter((row) => matchesQuery(query, row.toolCode, row.toolName, row.personName));
  const trimmed = query.trim();

  return (
    <div className="flex flex-col gap-5">
      <OfflineBanner description={`Showing the list from ${loadedAt}. It may be out of date.`} />
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row">
          <SearchField
            value={query}
            onChange={setQuery}
            label="Search by tool or crew name"
            placeholder="Search by tool or crew name"
            className="min-w-0"
          />
          <select
            aria-label="Filter by crew member"
            value={crewId}
            onChange={(event) => changeCrew(event.target.value)}
            className="h-14 w-full min-w-0 rounded-md border-2 border-input bg-background px-3 text-lg focus-visible:border-ring sm:w-52 sm:shrink-0"
          >
            <option value="">All crew</option>
            {[...crew].sort(([, a], [, b]) => a.localeCompare(b, "en")).map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
        </div>
        <p className="flex flex-wrap items-center gap-3 text-base text-muted-foreground md:text-lg" aria-live="polite">
          {overdue > 0 ? (
            <Pill icon={TriangleAlertIcon} tone="danger" size="md" className="text-base">
              {overdue} overdue
            </Pill>
          ) : null}
          <span className="hidden md:inline">
            {checkouts.length} {checkouts.length === 1 ? "tool" : "tools"} out · {peopleWord}
          </span>
          <span className="md:hidden">
            {checkouts.length} out · {peopleWord}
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
              {shown.length} of {checkouts.length} shown · filtered by “{trimmed}”
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

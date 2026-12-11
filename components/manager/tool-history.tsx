/**
 * A tool's history (story 9; frames M05, P03, MS1 "Tool history · only added").
 * Server-renderable: no hooks.
 */
import Link from "next/link";
import { ChevronLeftIcon, InfoIcon, LogInIcon, LogOutIcon, PlusIcon, TriangleAlertIcon } from "lucide-react";
import { ToolTag } from "@/components/brand/tool-tag";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import {
  OutWithPill,
  Pill,
  ToolStatusPill,
  daysWord,
  formatDay,
  yardDateTime,
  yardDay,
  yardShortDay,
} from "./common";
import type { AdminToolRow, HistoryEvent } from "./types";

export function BackToTools() {
  return (
    <Link
      href="/manager/tools"
      className="inline-flex min-h-target w-fit items-center gap-2 rounded-md pr-3 text-lg font-bold hover:bg-muted"
    >
      <ChevronLeftIcon aria-hidden className="size-5" /> Tools
    </Link>
  );
}

function HeaderStatus({ tool }: { tool: AdminToolRow }) {
  if (tool.status === "overdue") {
    return (
      <Pill icon={TriangleAlertIcon} tone="danger" size="md">
        Overdue · {daysWord(tool.daysLate)}
        {tool.holderName ? ` · ${tool.holderName}` : ""}
      </Pill>
    );
  }
  if (tool.status === "checked_out" && tool.holderName) return <OutWithPill name={tool.holderName} size="md" />;
  return <ToolStatusPill status={tool.status} size="md" />;
}

export function ToolHeading({ tool }: { tool: AdminToolRow }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <ToolTag code={tool.code} size="lg" retired={tool.status === "retired"} />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <h2 className="type-display-xl">{tool.name}</h2>
        <HeaderStatus tool={tool} />
      </div>
    </div>
  );
}

const EVENT_TITLE: Record<HistoryEvent["event"], string> = {
  checked_out: "Checked out",
  checked_in: "Checked in",
  added: "Added to tools",
};

function EventIcon({ event }: { event: HistoryEvent }) {
  const Icon = event.event === "checked_out" ? LogInIcon : event.event === "checked_in" ? LogOutIcon : PlusIcon;
  return (
    <span
      aria-hidden
      className={cn(
        "relative z-10 flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-foreground",
        event.event === "checked_out" && event.isOpen && "bg-primary text-primary-foreground",
        event.event === "checked_out" && !event.isOpen && "bg-secondary text-secondary-foreground",
        event.event !== "checked_out" && "bg-background text-foreground",
      )}
    >
      <Icon className="size-5" strokeWidth={2.25} />
    </span>
  );
}

export function HistoryTimeline({ events, timeZone }: { events: HistoryEvent[]; timeZone: string }) {
  return (
    <ol className="flex flex-col" aria-label="History, newest first">
      {events.map((event, index) => {
        const last = index === events.length - 1;
        return (
          <li key={`${event.event}-${event.checkoutId ?? "tool"}-${event.eventAt}`} className="relative flex gap-4 pb-8 last:pb-0">
            {!last ? <span aria-hidden className="absolute top-12 bottom-0 left-6 w-0.5 -translate-x-1/2 bg-border" /> : null}
            <EventIcon event={event} />
            <div className="flex min-w-0 flex-col gap-1 pt-2.5">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg">
                <span className="font-bold">{EVENT_TITLE[event.event]}</span>
                <span aria-hidden>·</span>
                <span>{event.actorName}</span>
                {event.isOpen ? (
                  <Pill icon={LogInIcon} tone="ink">
                    Out now
                  </Pill>
                ) : null}
              </p>
              <p className="text-base text-muted-foreground">
                {yardDateTime(event.eventAt, timeZone)}
                {event.event === "checked_out" && event.dueOn ? ` · due back ${formatDay(event.dueOn)}` : ""}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** MS1 "Tool history · only added": the tool has never gone out. */
export function NeverCheckedOut({ tool, timeZone }: { tool: AdminToolRow; timeZone: string }) {
  return (
    <Alert variant="info">
      <InfoIcon aria-hidden />
      <AlertTitle>Never checked out yet</AlertTitle>
      <AlertDescription>
        Added by {tool.createdByName} on {yardDay(tool.createdAt, timeZone)}. Check-outs will show
        here.
      </AlertDescription>
    </Alert>
  );
}

const STATUS_WORD: Record<AdminToolRow["status"], string> = {
  available: "Available",
  checked_out: "Checked out",
  overdue: "Overdue",
  retired: "Retired",
};

export function ToolSummaryCard({ tool, timeZone }: { tool: AdminToolRow; timeZone: string }) {
  const rows: [string, string][] = [
    ["Code", tool.code],
    ["Status", STATUS_WORD[tool.status]],
    ["Holder", tool.holderName ?? "—"],
    ["Due back", tool.dueOn ? formatDay(tool.dueOn) : "—"],
    ["Times out", `${tool.timesOut} since ${yardShortDay(tool.createdAt, timeZone)}`],
  ];
  return (
    <section aria-label={`${tool.code} summary`} className="rounded-xl border-2 border-foreground px-6 py-4">
      <dl className="flex flex-col">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[7rem_1fr] items-baseline gap-3 border-b border-border py-4">
            <dt className="text-base text-muted-foreground">{label}</dt>
            <dd className={cn("text-lg font-bold", label === "Code" && "font-mono")}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

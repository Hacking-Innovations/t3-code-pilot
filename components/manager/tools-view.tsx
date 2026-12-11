"use client";
/**
 * Tools (story 10; frames M06–M10, P04). Search + Tabs over v_tools_admin rows
 * loaded on the server (after requireManager()). Add tool / Retire live here.
 */
import { ArchiveIcon, BoxIcon, SearchIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/brand/empty-state";
import { ToolTag } from "@/components/brand/tool-tag";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { AddToolDialog } from "./add-tool-dialog";
import { HistoryLink, PageHeader, PersonChip, ToolStatusPill, yardShortDay } from "./common";
import { RetireDialog } from "./retire-dialog";
import { SearchField, matchesQuery } from "./search-field";
import { bodyCell, card, cardList, headCell, headRow, tableShell } from "./table-styles";
import type { AdminToolRow } from "./types";

export type ToolsTab = "all" | "available" | "checked_out" | "retired";

const TAB_LABELS: Record<ToolsTab, string> = {
  all: "All",
  available: "Available",
  checked_out: "Checked out",
  retired: "Retired",
};

export function inTab(tool: Pick<AdminToolRow, "status">, tab: ToolsTab): boolean {
  switch (tab) {
    case "all":
      return true;
    case "available":
      return tool.status === "available";
    case "checked_out":
      return tool.status === "checked_out" || tool.status === "overdue";
    case "retired":
      return tool.status === "retired";
  }
}

function RetireButton({ tool, onRetire }: { tool: AdminToolRow; onRetire: (tool: AdminToolRow) => void }) {
  if (tool.status === "retired") {
    return <span className="inline-flex min-h-target items-center px-2 text-base text-muted-foreground">Retired</span>;
  }
  return (
    <Button type="button" variant="ghost" onClick={() => onRetire(tool)} className="px-2">
      <ArchiveIcon aria-hidden className="size-5" /> Retire<span className="sr-only"> {tool.code}</span>
    </Button>
  );
}

function Holder({ tool }: { tool: AdminToolRow }) {
  if (!tool.holderName) return <span aria-label="Nobody">—</span>;
  return <PersonChip initials={tool.holderInitials ?? "?"} name={tool.holderName} />;
}

export function ToolsTable({
  tools,
  timeZone,
  highlightId,
  onRetire,
}: {
  tools: AdminToolRow[];
  timeZone: string;
  highlightId?: string | null;
  onRetire: (tool: AdminToolRow) => void;
}) {
  return (
    <div className={tableShell}>
      <Table>
        <TableHeader>
          <TableRow className={headRow}>
            <TableHead className={headCell}>Tool</TableHead>
            <TableHead className={headCell}>Status</TableHead>
            <TableHead className={headCell}>Who has it</TableHead>
            <TableHead className={headCell}>Last moved</TableHead>
            <TableHead className={headCell}>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tools.map((tool) => {
            const retired = tool.status === "retired";
            const fresh = tool.id === highlightId;
            return (
              <TableRow
                key={tool.id}
                data-status={tool.status}
                data-new={fresh || undefined}
                className={cn(fresh && "bg-accent hover:bg-accent")}
              >
                <TableCell className={bodyCell}>
                  <span className="flex items-center gap-3">
                    <ToolTag code={tool.code} retired={retired} />
                    <span className={cn("font-bold whitespace-normal", retired && "text-muted-foreground")}>
                      {tool.name}
                    </span>
                  </span>
                </TableCell>
                <TableCell className={bodyCell}>
                  <ToolStatusPill status={tool.status} />
                </TableCell>
                <TableCell className={bodyCell}>
                  <Holder tool={tool} />
                </TableCell>
                <TableCell className={cn(bodyCell, "font-mono text-muted-foreground")}>
                  {yardShortDay(tool.lastMovedAt, timeZone)}
                </TableCell>
                <TableCell className={cn(bodyCell, "text-right")}>
                  <span className="flex items-center justify-end gap-4">
                    <HistoryLink toolId={tool.id} toolCode={tool.code} />
                    <RetireButton tool={tool} onRetire={onRetire} />
                  </span>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

export function ToolCards({
  tools,
  highlightId,
  onRetire,
}: {
  tools: AdminToolRow[];
  highlightId?: string | null;
  onRetire: (tool: AdminToolRow) => void;
}) {
  return (
    <ul className={cardList}>
      {tools.map((tool) => {
        const retired = tool.status === "retired";
        return (
          <li
            key={tool.id}
            data-status={tool.status}
            className={cn(card, tool.id === highlightId && "border-foreground bg-accent")}
          >
            <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <ToolTag code={tool.code} retired={retired} />
              <span className={cn("min-w-0 flex-1 text-lg font-bold", retired && "text-muted-foreground")}>
                {tool.name}
              </span>
              <ToolStatusPill status={tool.status} />
            </span>
            {tool.holderName ? <Holder tool={tool} /> : null}
            <span className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
              <HistoryLink toolId={tool.id} toolCode={tool.code} />
              <RetireButton tool={tool} onRetire={onRetire} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function ToolsView({
  tools,
  timeZone,
  initialQuery = "",
}: {
  tools: AdminToolRow[];
  timeZone: string;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [tab, setTab] = useState<ToolsTab>("all");
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [retireTarget, setRetireTarget] = useState<AdminToolRow | null>(null);

  const counts: Record<ToolsTab, number> = {
    all: tools.length,
    available: tools.filter((tool) => inTab(tool, "available")).length,
    checked_out: tools.filter((tool) => inTab(tool, "checked_out")).length,
    retired: tools.filter((tool) => inTab(tool, "retired")).length,
  };
  const shown = tools.filter((tool) => inTab(tool, tab) && matchesQuery(query, tool.code, tool.name));
  const trimmed = query.trim();

  return (
    <section className="flex flex-col">
      <PageHeader
        title="Tools"
        subtitle="Add new tools or retire ones you no longer use."
        action={<AddToolDialog onAdded={setHighlightId} />}
      />

      {tools.length === 0 ? (
        <EmptyState
          icon={BoxIcon}
          title="No tools yet"
          description="Add the first tool with its name and short code. It shows as available to the crew right away."
        />
      ) : (
        <Tabs value={tab} onValueChange={(value) => setTab(value as ToolsTab)} className="gap-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <SearchField
              value={query}
              onChange={setQuery}
              label="Search tool name or code"
              placeholder="Search tool name or code"
              className="md:max-w-lg"
            />
            <TabsList
              aria-label="Filter tools"
              className="grid h-auto w-full grid-cols-2 gap-1 rounded-lg p-1 group-data-horizontal/tabs:h-auto md:flex md:w-fit"
            >
              {(Object.keys(TAB_LABELS) as ToolsTab[]).map((key) => (
                <TabsTrigger
                  key={key}
                  value={key}
                  className="min-h-target px-4 text-base text-foreground data-active:font-bold"
                >
                  {TAB_LABELS[key]} {counts[key]}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <TabsContent value={tab} className="flex flex-col gap-5 text-base">
            {shown.length === 0 ? (
              <EmptyState
                icon={SearchIcon}
                title={trimmed ? `No tools match “${trimmed}”` : `No ${TAB_LABELS[tab].toLowerCase()} tools`}
                description={trimmed ? "Try a tool code like PT-04 or part of a name." : undefined}
                action={
                  trimmed ? (
                    <Button variant="outline" onClick={() => setQuery("")}>
                      <XIcon aria-hidden /> Clear search
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <ToolsTable tools={shown} timeZone={timeZone} highlightId={highlightId} onRetire={setRetireTarget} />
                <ToolCards tools={shown} highlightId={highlightId} onRetire={setRetireTarget} />
              </>
            )}
            <p className="text-base text-muted-foreground">
              Retired tools stay here for history. They never show in the crew pick list.
            </p>
          </TabsContent>
        </Tabs>
      )}

      <RetireDialog
        key={retireTarget?.id ?? "none"}
        tool={retireTarget}
        onOpenChange={(open) => {
          if (!open) setRetireTarget(null);
        }}
      />
    </section>
  );
}

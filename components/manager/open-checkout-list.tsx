/**
 * Open checkouts: desktop Table (M02 / M04) and phone Card list (P01 / P02).
 * Plain components (no hooks): used by the who-has-what client view and the
 * overdue server page.
 */
import Link from "next/link";
import { ToolTag } from "@/components/brand/tool-tag";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  HistoryLink,
  LatePill,
  OpenStatusPill,
  PersonChip,
  formatDay,
  openCheckoutStatus,
  overdueTint,
  yardDay,
} from "./common";
import { bodyCell, card, cardList, headCell, headRow, tableShell } from "./table-styles";
import type { OpenCheckoutRow } from "./types";

function ToolCell({ row }: { row: OpenCheckoutRow }) {
  return (
    <span className="flex items-center gap-3">
      <ToolTag code={row.toolCode} />
      <span className="font-bold whitespace-normal">{row.toolName}</span>
    </span>
  );
}

/** Desktop Table for who-has-what (M02 / M03). */
export function WhoHasWhatTable({ rows, today, timeZone }: { rows: OpenCheckoutRow[]; today: string; timeZone: string }) {
  return (
    <div className={tableShell}>
      <Table>
        <TableHeader>
          <TableRow className={headRow}>
            <TableHead className={headCell}>Tool</TableHead>
            <TableHead className={headCell}>Who has it</TableHead>
            <TableHead className={headCell}>Checked out</TableHead>
            <TableHead className={headCell}>Due back</TableHead>
            <TableHead className={headCell}>Status</TableHead>
            <TableHead className={headCell}>
              <span className="sr-only">History</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const status = openCheckoutStatus(row, today);
            const late = status.kind === "overdue";
            return (
              <TableRow key={row.checkoutId} data-overdue={late || undefined} className={cn(late && overdueTint)}>
                <TableCell className={bodyCell}>
                  <ToolCell row={row} />
                </TableCell>
                <TableCell className={bodyCell}>
                  <PersonChip initials={row.personInitials} name={row.personName} />
                </TableCell>
                <TableCell className={cn(bodyCell, "font-mono text-muted-foreground")}>
                  {yardDay(row.checkedOutAt, timeZone)}
                </TableCell>
                <TableCell className={cn(bodyCell, "font-mono", late && "font-bold text-destructive")}>
                  {formatDay(row.dueOn)}
                </TableCell>
                <TableCell className={bodyCell}>
                  <OpenStatusPill status={status} />
                </TableCell>
                <TableCell className={cn(bodyCell, "text-right")}>
                  <HistoryLink toolId={row.toolId} toolCode={row.toolCode} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

/** Desktop Table for the overdue list (M04). */
export function OverdueTable({ rows }: { rows: OpenCheckoutRow[] }) {
  return (
    <div className={tableShell}>
      <Table>
        <TableHeader>
          <TableRow className={headRow}>
            <TableHead className={headCell}>Tool</TableHead>
            <TableHead className={headCell}>Who has it</TableHead>
            <TableHead className={headCell}>Was due</TableHead>
            <TableHead className={headCell}>How late</TableHead>
            <TableHead className={headCell}>
              <span className="sr-only">History</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.checkoutId} data-overdue className={overdueTint}>
              <TableCell className={bodyCell}>
                <ToolCell row={row} />
              </TableCell>
              <TableCell className={bodyCell}>
                <PersonChip initials={row.personInitials} name={row.personName} />
              </TableCell>
              <TableCell className={cn(bodyCell, "font-mono font-bold text-destructive")}>{formatDay(row.dueOn)}</TableCell>
              <TableCell className={bodyCell}>
                <LatePill days={row.daysLate} />
              </TableCell>
              <TableCell className={cn(bodyCell, "text-right")}>
                <HistoryLink toolId={row.toolId} toolCode={row.toolCode} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Phone Card list (P01 / P02). Each card opens the tool's history. */
export function OpenCheckoutCards({
  rows,
  today,
  showOverdueLabel = false,
}: {
  rows: OpenCheckoutRow[];
  today: string;
  showOverdueLabel?: boolean;
}) {
  return (
    <ul className={cardList}>
      {rows.map((row) => {
        const status = openCheckoutStatus(row, today);
        const late = status.kind === "overdue";
        return (
          <li key={row.checkoutId}>
            <Link
              href={`/manager/tools/${row.toolId}/history`}
              data-overdue={late || undefined}
              className={cn(card, "min-h-target", late && cn("border-destructive", overdueTint))}
            >
              <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <ToolTag code={row.toolCode} />
                <span className={cn("min-w-0 flex-1 text-lg font-bold", late && showOverdueLabel && "basis-28")}>
                  {row.toolName}
                </span>
                <OpenStatusPill status={status} compact={!(late && showOverdueLabel)} />
              </span>
              <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <PersonChip initials={row.personInitials} name={row.personName} />
                <span className={cn("text-base", late ? "font-bold text-destructive" : "text-muted-foreground")}>
                  {late ? "Was due" : "Due"} {formatDay(row.dueOn)}
                </span>
              </span>
              <span className="sr-only">Open history of {row.toolCode}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

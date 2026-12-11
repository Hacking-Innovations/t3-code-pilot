/**
 * Crew list (story 11; frames M11, P05). Read-only: no add/edit/remove controls (v1).
 * Server-renderable: no hooks.
 */
import { InfoIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { CrewRolePill, Initials, ManagerRolePill, PersonChip } from "./common";
import { bodyCell, headCell, headRow, tableShell } from "./table-styles";
import type { CrewRow } from "./types";

function canOpen(person: CrewRow): string {
  return person.isManager ? "Find, My tools, all manager pages" : "Find, My tools";
}

function RolePills({ person, short = false }: { person: CrewRow; short?: boolean }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      {/* The view's label is the accessible text; the pills repeat it visually (icon + word). */}
      <span className="sr-only">{person.roleLabel}</span>
      <span aria-hidden className="flex flex-wrap items-center gap-2">
        {person.isManager ? <ManagerRolePill /> : null}
        <CrewRolePill short={short && person.isManager} />
      </span>
    </span>
  );
}

export function CrewTable({ crew }: { crew: CrewRow[] }) {
  return (
    <div className={tableShell}>
      <Table>
        <TableHeader>
          <TableRow className={headRow}>
            <TableHead className={headCell}>Name</TableHead>
            <TableHead className={headCell}>Role</TableHead>
            <TableHead className={headCell}>Can open</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {crew.map((person) => (
            <TableRow key={person.id} data-manager={person.isManager || undefined}>
              <TableCell className={bodyCell}>
                <PersonChip initials={person.initials} name={person.displayName} />
              </TableCell>
              <TableCell className={bodyCell}>
                <RolePills person={person} />
              </TableCell>
              <TableCell className={cn(bodyCell, "text-lg text-muted-foreground")}>{canOpen(person)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function CrewCards({ crew }: { crew: CrewRow[] }) {
  return (
    <ul className="flex flex-col md:hidden">
      {crew.map((person) => (
        <li
          key={person.id}
          data-manager={person.isManager || undefined}
          className="flex min-h-target flex-wrap items-center justify-between gap-3 border-b-2 border-border py-4"
        >
          <span className="flex min-w-0 items-center gap-3">
            <Initials initials={person.initials} className="size-12" />
            <span className="text-lg font-bold">{person.displayName}</span>
          </span>
          <RolePills person={person} short />
        </li>
      ))}
    </ul>
  );
}

export function DemoPeopleNote() {
  return (
    <>
      <Alert variant="info" className="hidden md:grid">
        <InfoIcon aria-hidden />
        <AlertTitle className="text-lg">People are set up for the demo</AlertTitle>
        <AlertDescription className="text-base">
          Adding, editing or removing people comes in a later version.
        </AlertDescription>
      </Alert>
      <Alert variant="info" className="md:hidden">
        <InfoIcon aria-hidden />
        <AlertTitle className="text-lg">Demo people</AlertTitle>
        <AlertDescription className="text-base">Adding or editing people comes later.</AlertDescription>
      </Alert>
    </>
  );
}

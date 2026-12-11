"use client";
/**
 * Frame 10 "Can't check out": the tool is already shown as out before tapping.
 * Nothing is sent to the server and no holder is named (story 6).
 */
import { SearchIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import type { ToolListItem } from "@/lib/contracts";
import { SheetHandle, sheetContentClass } from "./checkout-sheet";
import { ToolHeading } from "./tool-heading";

export function CantCheckoutPanel({ tool, onFindAnother }: { tool: ToolListItem; onFindAnother: () => void }) {
  return (
    <div data-slot="cant-checkout-panel" className="flex flex-col gap-6">
      <ToolHeading tool={tool} />
      <Alert variant="destructive">
        <TriangleAlertIcon aria-hidden />
        <AlertTitle className="text-lg">Already checked out</AlertTitle>
        <AlertDescription className="text-base">
          Someone else has {tool.code} right now, so it can&apos;t be checked out. Nothing was saved.
        </AlertDescription>
      </Alert>
      <Button variant="outline" size="lg" className="w-full" onClick={onFindAnother}>
        <SearchIcon aria-hidden className="size-5" /> Find another tool
      </Button>
    </div>
  );
}

export interface CantCheckoutSheetProps {
  tool: ToolListItem | null;
  onOpenChange: (open: boolean) => void;
  onFindAnother: () => void;
}

export function CantCheckoutSheet({ tool, onOpenChange, onFindAnother }: CantCheckoutSheetProps) {
  return (
    <Sheet open={tool !== null} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className={sheetContentClass}>
        <SheetHandle />
        <SheetTitle className="type-display-2xl pr-12">Can&apos;t check out</SheetTitle>
        <SheetDescription className="sr-only">This tool is already checked out.</SheetDescription>
        {tool ? <CantCheckoutPanel tool={tool} onFindAnother={onFindAnother} /> : null}
      </SheetContent>
    </Sheet>
  );
}

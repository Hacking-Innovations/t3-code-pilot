"use client";
/**
 * Retire a tool (story 10; frames M09 confirm, M10 blocked).
 * A tool that is out cannot be retired: the dialog says "Check it in first".
 * The server (retire_tool(), TOOL_CHECKED_OUT) is the judge; the client only
 * shows the blocked state early when the list already says the tool is out.
 */
import { ArchiveIcon, TriangleAlertIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ToolTag } from "@/components/brand/tool-tag";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { retireTool } from "@/lib/actions/tools";
import type { ToolAdminResult } from "@/lib/contracts";
import { OutWithPill, ToolStatusPill } from "./common";
import type { AdminToolRow } from "./types";

export type RetireStep = "confirm" | "blocked" | "error";

/** Where a retireTool() result sends the dialog. */
export function retireStepFor(result: ToolAdminResult): RetireStep | "done" {
  if (result.ok) return "done";
  return result.code === "TOOL_CHECKED_OUT" ? "blocked" : "error";
}

export function isOut(tool: Pick<AdminToolRow, "status">): boolean {
  return tool.status === "checked_out" || tool.status === "overdue";
}

function ToolSummary({ tool, blocked }: { tool: AdminToolRow; blocked: boolean }) {
  return (
    <div className="flex items-center gap-4 rounded-md bg-muted p-4">
      <ToolTag code={tool.code} size="lg" />
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-lg font-bold">{tool.name}</span>
        {blocked && tool.holderName ? (
          <OutWithPill name={tool.holderName} />
        ) : (
          <ToolStatusPill status={blocked ? "checked_out" : tool.status} />
        )}
      </div>
    </div>
  );
}

/** M10's Alert. Exported for tests. */
export function RetireBlockedNotice({ code }: { code: string }) {
  return (
    <Alert variant="destructive">
      <TriangleAlertIcon aria-hidden />
      <AlertTitle className="text-lg">Check it in first</AlertTitle>
      <AlertDescription className="text-base">
        {code} is checked out, so it can&apos;t be retired. Once it&apos;s checked in, you can retire it.
      </AlertDescription>
    </Alert>
  );
}

/** Dialog body for one step. Exported so tests can render each state without a portal. */
export function RetireDialogBody({
  tool,
  step,
  pending = false,
  onConfirm,
  inDialog = false,
}: {
  tool: AdminToolRow;
  step: RetireStep;
  pending?: boolean;
  onConfirm?: () => void;
  /** True inside the Radix Dialog (real Title/Close parts); false when rendered alone. */
  inDialog?: boolean;
}) {
  const blocked = step === "blocked";
  return (
    <div className="flex flex-col gap-5">
      <DialogTitleText blocked={blocked} code={tool.code} inDialog={inDialog} />
      <ToolSummary tool={tool} blocked={blocked} />
      {blocked ? (
        <RetireBlockedNotice code={tool.code} />
      ) : (
        <p className="text-base">
          Crew won&apos;t see it in the pick list anymore. You&apos;ll still find it here, marked Retired, with its
          history.
        </p>
      )}
      {step === "error" ? (
        <Alert variant="destructive">
          <TriangleAlertIcon aria-hidden />
          <AlertTitle>{tool.code} wasn&apos;t retired</AlertTitle>
          <AlertDescription>Nothing changed. Try again in a moment.</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-row flex-wrap justify-end gap-3">
        {blocked ? (
          <>
            <Button type="button" variant="destructive" size="lg" disabled>
              <ArchiveIcon aria-hidden className="size-5" /> Retire tool
            </Button>
            <DialogCloseButton label="OK" variant="default" inDialog={inDialog} />
          </>
        ) : (
          <>
            <DialogCloseButton label="Cancel" variant="outline" disabled={pending} inDialog={inDialog} />
            <Button type="button" variant="destructive" size="lg" onClick={onConfirm} disabled={pending}>
              <ArchiveIcon aria-hidden className="size-5" /> {pending ? "Retiring…" : "Retire tool"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/* Title/close wrappers: real Radix parts inside the dialog, plain markup when rendered alone (tests). */
function DialogTitleText({ blocked, code, inDialog }: { blocked: boolean; code: string; inDialog: boolean }) {
  const text = blocked ? `Can't retire ${code} yet` : `Retire ${code}?`;
  return inDialog ? (
    <DialogTitle className="type-display-xl">{text}</DialogTitle>
  ) : (
    <h2 className="type-display-xl">{text}</h2>
  );
}

function DialogCloseButton({
  label,
  variant,
  disabled,
  inDialog,
}: {
  label: string;
  variant: "default" | "outline";
  disabled?: boolean;
  inDialog: boolean;
}) {
  const button = (
    <Button type="button" variant={variant} size="lg" disabled={disabled}>
      {label}
    </Button>
  );
  return inDialog ? <DialogClose asChild>{button}</DialogClose> : button;
}

export function RetireDialog({
  tool,
  onOpenChange,
}: {
  /** The tool to retire; null = closed. Re-mount (key) per tool to reset the step. */
  tool: AdminToolRow | null;
  onOpenChange: (open: boolean) => void;
}) {
  const [step, setStep] = useState<RetireStep>(tool && isOut(tool) ? "blocked" : "confirm");
  const [pending, startTransition] = useTransition();

  function confirm() {
    if (!tool) return;
    startTransition(async () => {
      let result: ToolAdminResult;
      try {
        result = await retireTool(tool.id);
      } catch {
        result = { ok: false, code: "UNKNOWN" };
      }
      const next = retireStepFor(result);
      if (next === "done") {
        toast.success(`${tool.code} ${tool.name} retired`, {
          description: "Crew won't see it in the pick list anymore.",
        });
        onOpenChange(false);
        return;
      }
      setStep(next);
    });
  }

  return (
    <Dialog open={tool !== null} onOpenChange={onOpenChange}>
      {tool ? (
        <DialogContent showCloseButton={false} className="p-6 sm:max-w-lg">
          <DialogDescription className="sr-only">
            {step === "blocked" ? `${tool.code} is checked out.` : `Retire ${tool.code} ${tool.name}.`}
          </DialogDescription>
          <RetireDialogBody tool={tool} step={step} pending={pending} onConfirm={confirm} inDialog />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

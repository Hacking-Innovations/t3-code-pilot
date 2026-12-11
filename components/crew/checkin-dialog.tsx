"use client";
/**
 * Check-in confirm (frames 11, 18; story 5). Calls checkinTool(); NOT_YOURS
 * shows "This tool isn't checked out to you" and nothing changes.
 */
import { useRouter } from "next/navigation";
import { LoaderIcon, LogOutIcon, RotateCwIcon, TriangleAlertIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useOnline } from "@/components/brand/offline-banner";
import { ToolTag } from "@/components/brand/tool-tag";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { checkinTool } from "@/lib/actions/checkin";
import type { CheckinErrorCode, CheckinResult, MyCheckout } from "@/lib/contracts";
import { formatDay } from "@/lib/dates";
import { checkinErrorCopy, outSinceLabel } from "./logic";

export interface CheckinPanelProps {
  checkout: MyCheckout;
  today: string;
  pending: boolean;
  online: boolean;
  error: CheckinErrorCode | null;
  onConfirm: () => void;
}

/** Dialog body (stateless, for tests). Buttons other than confirm are DialogClose. */
export function CheckinPanel({ checkout, today, pending, online, error, onConfirm }: CheckinPanelProps) {
  const copy = error ? checkinErrorCopy(error) : null;
  return (
    <div data-slot="checkin-panel" className="flex flex-col gap-5">
      <div className="flex items-center gap-4 rounded-lg bg-muted p-4">
        <ToolTag code={checkout.toolCode} size="lg" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-lg leading-tight font-bold">{checkout.toolName}</p>
          <p className="text-sm text-muted-foreground">
            Out since {outSinceLabel(checkout.checkedOutAt, today)} · due {formatDay(checkout.dueOn)}
          </p>
        </div>
      </div>

      {copy ? (
        <Alert variant="destructive" data-code={error}>
          <TriangleAlertIcon aria-hidden />
          <AlertTitle>{copy.title}</AlertTitle>
          <AlertDescription>{copy.description}</AlertDescription>
        </Alert>
      ) : null}

      {copy && !copy.retry ? (
        <DialogClose asChild>
          <Button variant="outline" size="lg" className="w-full">
            Close
          </Button>
        </DialogClose>
      ) : (
        <div className="flex flex-col gap-2">
          <Button size="lg" className="w-full" disabled={pending || !online} onClick={onConfirm}>
            {pending ? (
              <LoaderIcon aria-hidden className="size-5 motion-safe:animate-spin" />
            ) : copy ? (
              <RotateCwIcon aria-hidden className="size-5" />
            ) : (
              <LogOutIcon aria-hidden className="size-5" />
            )}
            {pending ? "Checking in…" : copy ? "Try again" : "Yes, check it in"}
          </Button>
          {!online ? <p className="text-center text-sm text-muted-foreground">Checking in needs a signal.</p> : null}
          <DialogClose asChild>
            <Button variant="ghost" size="lg" className="w-full">
              Cancel
            </Button>
          </DialogClose>
        </div>
      )}
    </div>
  );
}

export interface CheckinDialogProps {
  checkout: MyCheckout;
  today: string;
  /** Overdue cards get the yellow (primary) button; others get outline. */
  emphasis?: boolean;
}

export function CheckinDialog({ checkout, today, emphasis = false }: CheckinDialogProps) {
  const router = useRouter();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<CheckinErrorCode | null>(null);
  const [pending, startTransition] = useTransition();

  function confirm() {
    if (pending || !online) return;
    setError(null);
    startTransition(async () => {
      let result: CheckinResult;
      try {
        result = await checkinTool(checkout.toolId);
      } catch {
        result = { ok: false, code: "UNKNOWN" };
      }
      if (result.ok) {
        toast.success(`${checkout.toolCode} checked in`, { description: "It's back on the shelf and available." });
        setOpen(false);
        router.refresh();
      } else {
        setError(result.code);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant={emphasis ? "default" : "outline"} size="lg" className="w-full" disabled={!online}>
          <LogOutIcon aria-hidden className="size-5" /> Check in
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="gap-5 rounded-2xl p-6 sm:max-w-md">
        <div className="flex flex-col gap-2">
          <DialogTitle className="type-display-2xl">Check in {checkout.toolCode}?</DialogTitle>
          <DialogDescription className="text-lg text-muted-foreground">
            It will leave My tools and show as available to the crew.
          </DialogDescription>
        </div>
        <CheckinPanel
          checkout={checkout}
          today={today}
          pending={pending}
          online={online}
          error={error}
          onConfirm={confirm}
        />
      </DialogContent>
    </Dialog>
  );
}

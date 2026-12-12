"use client";
/**
 * Check-out sheet (frames 07, 08, 16 left/middle; story 3).
 *
 * - The return date is required: past days are disabled and the button stays
 *   disabled until a day is picked.
 * - Calls Lane D's checkoutTool(). On ok:false it renders D's
 *   <CheckoutResultAlert/> and never branches on the error code itself.
 * - The header owns the only status Badge:
 *   statusAfterCheckout(code) ?? tool.status (LANE-NOTES-D).
 * - When the alert renders its own "Find another tool" (ALREADY_CHECKED_OUT,
 *   TOOL_RETIRED) the sheet hides the date picker and the Check out button and
 *   adds no second one. ALREADY_YOURS is not a failure: the alert's
 *   "Go to My tools" is the only action.
 * - After any other failure the page list is refreshed; if the tool is no
 *   longer available the button becomes "Find another tool" (frame 16 right).
 */
import { useRouter } from "next/navigation";
import { CalendarCheckIcon, LoaderIcon, LogInIcon, RotateCwIcon, SearchIcon } from "lucide-react";
import { parseISO } from "date-fns";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  CheckoutResultAlert,
  rendersFindAnother,
  statusAfterCheckout,
} from "@/components/checkout/checkout-result-alert";
import { OfflineBanner, useOnline } from "@/components/brand/offline-banner";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { checkoutTool } from "@/lib/actions/checkout";
import type { CheckoutResult, ToolListItem } from "@/lib/contracts";
import { formatDay, toDateOnly } from "@/lib/dates";
import { checkoutButtonState, dueInLabel } from "./logic";
import { ToolHeading } from "./tool-heading";

type Failure = Extract<CheckoutResult, { ok: false }>;

export const sheetContentClass =
  "max-h-[92dvh] gap-6 overflow-y-auto rounded-t-2xl px-4 pt-3 pb-8 sm:mx-auto sm:max-w-lg sm:px-6";

export function SheetHandle() {
  return <span aria-hidden className="mx-auto h-1.5 w-11 shrink-0 rounded-full bg-border" />;
}

export interface CheckoutPanelProps {
  tool: ToolListItem;
  /** Yard today, `yyyy-MM-dd`. */
  today: string;
  dueOn: string | null;
  onPick: (dueOn: string | null) => void;
  pending: boolean;
  online: boolean;
  failure: Failure | null;
  onSubmit: () => void;
  onFindAnother: () => void;
}

/** The sheet body. Stateless, so it can be rendered on its own in tests. */
export function CheckoutPanel({
  tool,
  today,
  dueOn,
  onPick,
  pending,
  online,
  failure,
  onSubmit,
  onFindAnother,
}: CheckoutPanelProps) {
  const todayDate = parseISO(today);
  const selected = dueOn ? parseISO(dueOn) : undefined;
  // The single status Badge, owned by this header.
  const kind = (failure && statusAfterCheckout(failure.code)) ?? tool.status;
  // The alert carries the next step itself: its own "Find another tool", or "Go to My tools".
  const alertActs = failure !== null && (rendersFindAnother(failure.code) || failure.code === "ALREADY_YOURS");
  // The tool went out while the sheet was open (fresh status from crew_tools()).
  const gone = tool.status !== "available";
  const button = checkoutButtonState({ dueOn, toolCode: tool.code, pending, online, failed: failure !== null });

  return (
    <div data-slot="checkout-panel" className="flex flex-col gap-6">
      <ToolHeading tool={tool} status={kind} />

      {failure ? <CheckoutResultAlert result={failure} toolCode={tool.code} onFindAnother={onFindAnother} /> : null}
      <OfflineBanner description="Checking out needs a signal." />

      {alertActs ? null : gone ? (
        <Button variant="outline" size="lg" className="w-full" onClick={onFindAnother}>
          <SearchIcon aria-hidden className="size-5" /> Find another tool
        </Button>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <h3 id="due-label" className="text-lg font-bold">
              When will you bring it back?
            </h3>
            <p className="text-base text-muted-foreground" aria-live="polite">
              {dueOn ? (
                <>
                  Due back <strong className="text-foreground">{formatDay(dueOn)}</strong> · {dueInLabel(dueOn, today)}
                </>
              ) : (
                "Required. Pick a day on or after today."
              )}
            </p>
          </div>

          <div className="rounded-xl border-2 border-border p-2">
            <Calendar
              mode="single"
              required={false}
              aria-labelledby="due-label"
              selected={selected}
              onSelect={(d: Date | undefined) => onPick(d ? toDateOnly(d) : null)}
              today={todayDate}
              defaultMonth={selected ?? todayDate}
              startMonth={todayDate}
              disabled={[{ before: todayDate }]}
              showOutsideDays={false}
              className="w-full p-0 [--cell-size:--spacing(11)]"
              classNames={{
                root: "w-full",
                month_caption: "flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)",
                caption_label: "text-lg font-bold select-none",
                weekday: "flex-1 text-sm font-bold text-foreground select-none",
                today:
                  "[&>button]:border-2 [&>button]:border-foreground [&>button]:font-bold [&>button]:rounded-md",
                disabled: "text-muted-foreground [&>button]:line-through",
              }}
            />
          </div>

          <div className="flex flex-col gap-3">
            <Button
              variant="success"
              size="lg"
              className="w-full"
              disabled={button.disabled}
              aria-disabled={button.disabled}
              onClick={onSubmit}
            >
              {pending ? (
                <LoaderIcon aria-hidden className="size-5 motion-safe:animate-spin" />
              ) : failure ? (
                <RotateCwIcon aria-hidden className="size-5" />
              ) : (
                <LogInIcon aria-hidden className="size-5" />
              )}
              {button.label}
            </Button>
            {!dueOn ? (
              <p className="text-center text-base text-muted-foreground">Pick a return date to continue.</p>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

export interface CheckoutSheetProps {
  /** The tool with its latest status from the page list. Null = closed. */
  tool: ToolListItem | null;
  today: string;
  onOpenChange: (open: boolean) => void;
  onFindAnother: () => void;
}

export function CheckoutSheet({ tool, today, onOpenChange, onFindAnother }: CheckoutSheetProps) {
  const router = useRouter();
  const online = useOnline();
  const [dueOn, setDueOn] = useState<string | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [pending, startTransition] = useTransition();

  function reset() {
    setDueOn(null);
    setFailure(null);
  }

  function submit() {
    if (!tool || !dueOn || pending || !online) return;
    const { id, code } = tool;
    const due = dueOn;
    startTransition(async () => {
      let result: CheckoutResult;
      try {
        result = await checkoutTool(id, due);
      } catch {
        result = { ok: false, code: "UNKNOWN" };
      }
      if (result.ok) {
        toast.success(`${code} is checked out to you`, {
          description: `Due back ${formatDay(result.checkout.dueOn)}.`,
          icon: <CalendarCheckIcon className="size-4" />,
        });
        reset();
        onOpenChange(false);
        router.push("/my-tools");
        router.refresh();
      } else {
        setFailure(result);
        // Re-read crew_tools(): if the tool is gone, the sheet's Badge flips.
        router.refresh();
      }
    });
  }

  return (
    <Sheet
      open={tool !== null}
      onOpenChange={(open) => {
        if (!open) reset();
        onOpenChange(open);
      }}
    >
      <SheetContent side="bottom" className={sheetContentClass}>
        <SheetHandle />
        <SheetTitle className="type-display-2xl pr-12">Check out</SheetTitle>
        <SheetDescription className="sr-only">Pick a return date, then check the tool out.</SheetDescription>
        {tool ? (
          <CheckoutPanel
            tool={tool}
            today={today}
            dueOn={dueOn}
            onPick={(d) => {
              setDueOn(d);
            }}
            pending={pending}
            online={online}
            failure={failure}
            onSubmit={submit}
            onFindAnother={() => {
              reset();
              onFindAnother();
            }}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

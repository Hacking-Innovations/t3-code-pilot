/**
 * Rendered by Lane A's checkout sheet when checkoutTool() returns ok:false.
 * Frame 16 right: never names the holder; the sheet's Badge flips via
 * statusAfterCheckout() and the next step is "Find another tool".
 */
import { CheckIcon, SearchIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { SheetClose } from "@/components/ui/sheet";
import type { CheckoutErrorCode, CheckoutResult } from "@/lib/contracts";

export interface CheckoutResultAlertProps {
  result: Extract<CheckoutResult, { ok: false }>;
  /** The tool code, e.g. "IW-12", for copy that names the tool. */
  toolCode?: string;
  /** "Find another tool". Defaults to closing the enclosing Sheet. */
  onFindAnother?: () => void;
}

/** The Badge kind the sheet should show after a failed checkout (null = unchanged). */
export function statusAfterCheckout(code: CheckoutErrorCode): "checked_out" | "with_you" | "retired" | null {
  const kinds = { ALREADY_CHECKED_OUT: "checked_out", ALREADY_YOURS: "with_you", TOOL_RETIRED: "retired" } as const;
  return code in kinds ? kinds[code as keyof typeof kinds] : null;
}

const copy = (tool: string): Record<CheckoutErrorCode, [string, string]> => ({
  ALREADY_CHECKED_OUT: ["Someone just checked this out", `${tool} went out a moment ago. It's not yours, and nothing was saved.`],
  ALREADY_YOURS: ["It's already with you", `${tool} is checked out to you. You're all set.`],
  TOOL_RETIRED: ["This tool is retired", `${tool} is out of service and can't be checked out. Nothing was saved.`],
  BAD_DATE: ["Pick a return date", "The return date can't be in the past. Nothing was saved."],
  NOT_SIGNED_IN: ["You're signed out", "Sign in again to check out. Nothing was saved."],
  UNKNOWN: ["Checkout didn't save", "Nothing changed. Check your signal and try again."],
});

export function CheckoutResultAlert({ result, toolCode, onFindAnother }: CheckoutResultAlertProps) {
  const [title, body] = copy(toolCode ?? "This tool")[result.code];
  const yours = result.code === "ALREADY_YOURS";
  const findAnother = (
    <Button variant="outline" size="lg" className="w-full" onClick={onFindAnother}>
      <SearchIcon aria-hidden className="size-5" />
      Find another tool
    </Button>
  );
  return (
    <div className="grid gap-4" data-code={result.code}>
      <Alert variant={yours ? "default" : "destructive"}>
        {yours ? <CheckIcon aria-hidden /> : <TriangleAlertIcon aria-hidden />}
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{body}</AlertDescription>
      </Alert>
      {result.code === "ALREADY_CHECKED_OUT" || result.code === "TOOL_RETIRED"
        ? onFindAnother
          ? findAnother
          : <SheetClose asChild>{findAnother}</SheetClose>
        : null}
    </div>
  );
}

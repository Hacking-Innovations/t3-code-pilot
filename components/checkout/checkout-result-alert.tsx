/**
 * SCAFFOLD STUB — owned by Lane D (the race winner) after the fork.
 *
 * Rendered by Lane A's checkout sheet when checkoutTool() returns ok:false.
 * The scaffold shows the generic "Checkout didn't save" alert for every code;
 * Lane D adds the frame 16-right copy and states.
 */
import { TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { CheckoutResult } from "@/lib/contracts";

export interface CheckoutResultAlertProps {
  result: Extract<CheckoutResult, { ok: false }>;
  /** The tool code, e.g. "IW-12", for copy that names the tool. */
  toolCode?: string;
}

export function CheckoutResultAlert({ result }: CheckoutResultAlertProps) {
  return (
    <Alert variant="destructive" data-code={result.code}>
      <TriangleAlertIcon aria-hidden />
      <AlertTitle>Checkout didn&apos;t save</AlertTitle>
      <AlertDescription>Try again.</AlertDescription>
    </Alert>
  );
}

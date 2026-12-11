"use client";
/** S2 / S4 error Alert with "Try again" (frames 15, 17). */
import { useRouter } from "next/navigation";
import { RotateCwIcon, TriangleAlertIcon } from "lucide-react";
import { useTransition } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export interface LoadErrorProps {
  title: string;
  description: string;
  /** Called instead of router.refresh() (error.tsx passes its retry()). */
  onRetry?: () => void;
}

export function LoadError({ title, description, onRetry }: LoadErrorProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Alert variant="destructive" data-slot="load-error">
      <TriangleAlertIcon aria-hidden />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-3">
        <p>{description}</p>
        <Button
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => startTransition(() => (onRetry ? onRetry() : router.refresh()))}
        >
          <RotateCwIcon aria-hidden className={pending ? "motion-safe:animate-spin" : undefined} /> Try again
        </Button>
      </AlertDescription>
    </Alert>
  );
}

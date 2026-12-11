"use client";
/**
 * Offline banner (S1–S5 offline states). Shown while the browser is offline.
 * Use `useOnline()` to disable actions while offline (no offline queue).
 * Owned by the scaffold.
 */
import { WifiOffIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** True while the browser reports a connection. Always true during SSR. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}

export interface OfflineBannerProps {
  /** What needs a signal, e.g. "Checking out needs a signal." */
  description?: string;
  className?: string;
}

export function OfflineBanner({ description = "Checking out needs a signal.", className }: OfflineBannerProps) {
  const online = useOnline();
  if (online) return null;
  return (
    <Alert variant="warning" className={cn(className)} aria-live="polite">
      <WifiOffIcon aria-hidden />
      <AlertTitle>You&apos;re offline</AlertTitle>
      <AlertDescription>{description}</AlertDescription>
    </Alert>
  );
}

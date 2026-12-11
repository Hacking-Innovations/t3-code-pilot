"use client";
/** MS1 error state for manager pages: "Couldn't load …" + Try again. No error details are shown. */
import { RotateCwIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageHeader } from "./common";

export function ManagerError({ title, what, retry }: { title: string; what: string; retry: () => void }) {
  return (
    <section className="flex flex-col">
      <PageHeader title={title} />
      <Alert variant="destructive" className="md:max-w-2xl">
        <TriangleAlertIcon aria-hidden />
        <AlertTitle className="text-lg">Couldn&apos;t load {what}</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3 text-base">
          <span>Nothing is lost. Try again in a moment.</span>
          <Button type="button" variant="outline" onClick={() => retry()}>
            <RotateCwIcon aria-hidden /> Try again
          </Button>
        </AlertDescription>
      </Alert>
    </section>
  );
}

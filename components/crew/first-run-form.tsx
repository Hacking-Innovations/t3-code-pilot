"use client";
/**
 * First run (plan §2.5, not drawn in Paper): shown only while the roster is
 * empty. The first person types their name and becomes the manager.
 * Calls startFirstRun() from Lane B's lib/auth/actions.ts.
 */
import { useRouter } from "next/navigation";
import { InfoIcon, LoaderIcon, LogInIcon, TriangleAlertIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { useOnline } from "@/components/brand/offline-banner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { startFirstRun } from "@/lib/auth/actions";
import type { SignInResult } from "@/lib/contracts";
import { signInErrorCopy, validateFirstRunName, type SignInErrors } from "./logic";
import { FieldError, homeFor, NoConnectionAlert } from "./sign-in-form";

export function FirstRunForm() {
  const router = useRouter();
  const online = useOnline();
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<SignInErrors>({});
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending || !online) return;
    const problem = validateFirstRunName(name);
    if (problem) {
      setErrors({ person: problem });
      return;
    }
    setErrors({});
    startTransition(async () => {
      let result: SignInResult;
      try {
        result = await startFirstRun(name.trim());
      } catch {
        result = { ok: false, code: "UNKNOWN" };
      }
      if (result.ok) {
        router.replace(homeFor(result.session.actingRole));
        router.refresh();
        return;
      }
      setErrors(signInErrorCopy(result.code));
      // Someone else finished first run: reload to show the name picker.
      if (result.code === "ROSTER_NOT_EMPTY") router.refresh();
    });
  }

  return (
    <form data-slot="first-run-form" noValidate onSubmit={submit} className="flex flex-col gap-5">
      {!online ? (
        <NoConnectionAlert />
      ) : errors.alert ? (
        <Alert variant="destructive">
          <TriangleAlertIcon aria-hidden />
          <AlertTitle>{errors.alert.title}</AlertTitle>
          <AlertDescription>{errors.alert.description}</AlertDescription>
        </Alert>
      ) : (
        <Alert variant="info">
          <InfoIcon aria-hidden />
          <AlertTitle>No one is set up yet</AlertTitle>
          <AlertDescription>Type your name to start. You&apos;ll be the manager.</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="first-run-name" className="text-base font-bold">
          Your name
        </Label>
        <Input
          id="first-run-name"
          autoComplete="name"
          maxLength={40}
          placeholder="e.g. Jordan P."
          className="h-14 text-lg"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (errors.person) setErrors({});
          }}
          aria-invalid={errors.person ? true : undefined}
          aria-describedby={errors.person ? "first-run-name-error" : undefined}
        />
        {errors.person ? <FieldError id="first-run-name-error">{errors.person}</FieldError> : null}
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={pending || !online}>
        {pending ? (
          <LoaderIcon aria-hidden className="size-5 motion-safe:animate-spin" />
        ) : (
          <LogInIcon aria-hidden className="size-5" />
        )}
        {pending ? "Setting up…" : "Start as manager"}
      </Button>
    </form>
  );
}

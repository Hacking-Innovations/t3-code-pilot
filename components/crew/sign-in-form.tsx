"use client";
/**
 * Sign-in form (frames 03, 04, 14/S1, 19; story 1): pick your name and a role.
 * Calls signIn() from Lane B's lib/auth/actions.ts. The server re-checks
 * everything; the client checks only save a round trip.
 */
import { useRouter } from "next/navigation";
import { LoaderIcon, LogInIcon, TriangleAlertIcon, WifiOffIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { useOnline } from "@/components/brand/offline-banner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { signIn } from "@/lib/auth/actions";
import type { ActingRole, RosterPerson, SignInResult } from "@/lib/contracts";
import { roleLabel, signInErrorCopy, validateSignIn, type SignInErrors } from "./logic";

export const ROLE_OPTIONS: { value: ActingRole; label: string; hint: string }[] = [
  { value: "crew", label: "Crew member", hint: "Check tools out and in" },
  { value: "manager", label: "Manager", hint: "Crew tools plus who has what" },
];

export function homeFor(role: ActingRole): string {
  return role === "manager" ? "/manager/who-has-what" : "/find";
}

export function FieldError({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p id={id} className="flex items-center gap-1.5 text-sm font-bold text-destructive">
      <TriangleAlertIcon aria-hidden className="size-4" />
      {children}
    </p>
  );
}

export function NoConnectionAlert() {
  return (
    <Alert variant="warning" aria-live="polite">
      <WifiOffIcon aria-hidden />
      <AlertTitle>No connection</AlertTitle>
      <AlertDescription>Signing in needs a signal. Move closer to the shop Wi-Fi, then try again.</AlertDescription>
    </Alert>
  );
}

export interface SignInFormProps {
  roster: RosterPerson[];
  /** Start with errors showing (tests / server hand-off). */
  initialErrors?: SignInErrors;
}

const triggerClass = "h-14 w-full text-lg data-placeholder:text-muted-foreground";
const itemClass = "flex-col items-start gap-0.5 py-2.5 pl-3 text-base";

export function SignInForm({ roster, initialErrors = {} }: SignInFormProps) {
  const router = useRouter();
  const online = useOnline();
  const [personId, setPersonId] = useState<string>("");
  const [role, setRole] = useState<ActingRole>("crew");
  const [errors, setErrors] = useState<SignInErrors>(initialErrors);
  const [pending, startTransition] = useTransition();

  const person = roster.find((p) => p.id === personId);
  const roleOption = ROLE_OPTIONS.find((r) => r.value === role);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending || !online) return;
    const found = validateSignIn(personId, role, roster);
    setErrors(found);
    if (found.alert) return;

    startTransition(async () => {
      let result: SignInResult;
      try {
        result = await signIn(personId, role);
      } catch {
        result = { ok: false, code: "UNKNOWN" };
      }
      if (result.ok) {
        router.replace(homeFor(result.session.actingRole));
        router.refresh();
      } else {
        setErrors(signInErrorCopy(result.code, person?.displayName));
      }
    });
  }

  return (
    <form data-slot="sign-in-form" noValidate onSubmit={submit} className="flex flex-col gap-5">
      {!online ? (
        <NoConnectionAlert />
      ) : errors.alert ? (
        <Alert variant="destructive">
          <TriangleAlertIcon aria-hidden />
          <AlertTitle>{errors.alert.title}</AlertTitle>
          <AlertDescription>{errors.alert.description}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-2">
        <Label htmlFor="sign-in-person" className="text-base font-bold">
          Your name
        </Label>
        <Select
          value={personId}
          onValueChange={(v) => {
            setPersonId(v);
            setErrors({});
          }}
        >
          <SelectTrigger
            id="sign-in-person"
            className={triggerClass}
            aria-invalid={errors.person ? true : undefined}
            aria-describedby={errors.person ? "sign-in-person-error" : undefined}
          >
            <SelectValue placeholder="Pick your name">{person?.displayName}</SelectValue>
          </SelectTrigger>
          <SelectContent position="popper" className="w-(--radix-select-trigger-width) border-2 border-foreground">
            {roster.map((p) => (
              <SelectItem key={p.id} value={p.id} className={itemClass}>
                <span className="font-bold">{p.displayName}</span>
                <span className="text-sm text-muted-foreground">{roleLabel(p)}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.person ? <FieldError id="sign-in-person-error">{errors.person}</FieldError> : null}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="sign-in-role" className="text-base font-bold">
          I am signing in as
        </Label>
        <Select
          value={role}
          onValueChange={(v) => {
            setRole(v as ActingRole);
            setErrors({});
          }}
        >
          <SelectTrigger
            id="sign-in-role"
            className={triggerClass}
            aria-invalid={errors.role ? true : undefined}
            aria-describedby={errors.role ? "sign-in-role-error" : undefined}
          >
            <SelectValue>{roleOption?.label}</SelectValue>
          </SelectTrigger>
          <SelectContent position="popper" className="w-(--radix-select-trigger-width) border-2 border-foreground">
            {ROLE_OPTIONS.map((r) => (
              <SelectItem key={r.value} value={r.value} className={itemClass}>
                <span className="font-bold">{r.label}</span>
                <span className="text-sm text-muted-foreground">{r.hint}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.role ? <FieldError id="sign-in-role-error">{errors.role}</FieldError> : null}
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={pending || !online}>
        {pending ? (
          <LoaderIcon aria-hidden className="size-5 motion-safe:animate-spin" />
        ) : (
          <LogInIcon aria-hidden className="size-5" />
        )}
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

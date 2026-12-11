"use client";
/**
 * Manager-only "Add a test crew member" form (Q3). Name only; the person is
 * always crew. Calls addCrewMember() (which runs requireManager() first).
 */
import { CheckIcon, TriangleAlertIcon, UserPlusIcon } from "lucide-react";
import { useId, useState, useTransition, type FormEvent } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addCrewMember } from "@/lib/auth/actions";
import type { AddCrewErrorCode, AddCrewResult } from "@/lib/contracts";

const NAME_MAX = 40;

export type AddCrewMessage = { field: boolean; text: string };

export function addCrewErrorMessage(code: AddCrewErrorCode): AddCrewMessage {
  switch (code) {
    case "NAME_TAKEN":
      return { field: true, text: "Someone already has that name. Add a last initial, like “Sam K.”" };
    case "INVALID_NAME":
      return { field: true, text: `Enter a name from 1 to ${NAME_MAX} characters.` };
    case "FORBIDDEN":
      return { field: false, text: "Only a manager session can add people. Sign in as Manager and try again." };
    default:
      return { field: false, text: "They weren't added. Nothing changed. Try again in a moment." };
  }
}

/** The form body; exported so tests can render each state. */
export function AddCrewFields({
  name,
  error,
  added,
  pending = false,
  onNameChange,
  onSubmit,
}: {
  name: string;
  error?: AddCrewMessage | null;
  /** Display name of the person just added. */
  added?: string | null;
  pending?: boolean;
  onNameChange?: (value: string) => void;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const id = useId();
  const fieldError = error?.field ? error.text : null;
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {added ? (
        <Alert variant="default" aria-live="polite">
          <CheckIcon aria-hidden />
          <AlertTitle className="text-lg">{added} added as a crew member</AlertTitle>
          <AlertDescription className="text-base">
            They can pick their name on the sign-in screen now.
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor={id} className="text-base font-bold">
          Name
        </Label>
        <Input
          id={id}
          name="displayName"
          value={name}
          onChange={onNameChange ? (event) => onNameChange(event.target.value) : undefined}
          readOnly={!onNameChange}
          placeholder="e.g. Sam K."
          maxLength={NAME_MAX}
          autoComplete="off"
          disabled={pending}
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={fieldError ? `${id}-error` : `${id}-hint`}
          className="h-14 text-lg"
        />
        {fieldError ? (
          <p id={`${id}-error`} className="flex items-start gap-2 text-sm font-bold text-destructive">
            <TriangleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
            {fieldError}
          </p>
        ) : (
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            First name and last initial, as it should show on the sign-in list.
          </p>
        )}
      </div>
      {error && !error.field ? (
        <Alert variant="destructive">
          <TriangleAlertIcon aria-hidden />
          <AlertTitle>Couldn&apos;t add them</AlertTitle>
          <AlertDescription>{error.text}</AlertDescription>
        </Alert>
      ) : null}
      <Button type="submit" size="lg" disabled={pending} className="w-full md:w-fit">
        <UserPlusIcon aria-hidden className="size-5" /> {pending ? "Adding…" : "Add crew member"}
      </Button>
    </form>
  );
}

export function AddCrewForm() {
  const [name, setName] = useState("");
  const [error, setError] = useState<AddCrewMessage | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdded(null);
    if (!name.trim()) {
      setError(addCrewErrorMessage("INVALID_NAME"));
      return;
    }
    startTransition(async () => {
      let result: AddCrewResult;
      try {
        result = await addCrewMember(name);
      } catch {
        result = { ok: false, code: "UNKNOWN" };
      }
      if (!result.ok) {
        setError(addCrewErrorMessage(result.code));
        return;
      }
      setError(null);
      setName("");
      setAdded(result.person.displayName);
    });
  }

  return (
    <AddCrewFields
      name={name}
      error={error}
      added={added}
      pending={pending}
      onNameChange={(value) => {
        setName(value);
        setError(null);
      }}
      onSubmit={onSubmit}
    />
  );
}

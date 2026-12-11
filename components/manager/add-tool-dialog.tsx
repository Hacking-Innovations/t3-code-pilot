"use client";
/**
 * Add a tool (story 10; frames M07, M08, P04, MS1 "Add tool · fields empty / code taken").
 * Calls the addTool server action; the server trims + uppercases the code and
 * is the only judge of format and uniqueness.
 */
import { InfoIcon, PlusIcon, TriangleAlertIcon } from "lucide-react";
import { useId, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { ToolTag } from "@/components/brand/tool-tag";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addTool } from "@/lib/actions/tools";
import type { ToolAdminResult } from "@/lib/contracts";
import { ToolStatusPill } from "./common";

export interface AddToolErrors {
  name?: string;
  code?: string;
  /** Not tied to one field (access, network). */
  form?: string;
}

/** What the user typed, shown the way the server will save it. */
export function displayCode(code: string): string {
  return code.trim().toUpperCase();
}

/** Inline messages for a failed addTool() (P04: "IW-12 is already used by Impact wrench. Try another code."). */
export function addToolErrors(result: Extract<ToolAdminResult, { ok: false }>, code: string): AddToolErrors {
  const shown = displayCode(code);
  switch (result.code) {
    case "CODE_TAKEN":
      return {
        code: result.takenByToolName
          ? `${shown} is already used by ${result.takenByToolName}. Try another code.`
          : `${shown} is already used by another tool. Try another code.`,
      };
    case "BAD_CODE":
      return { code: "Use letters, a dash, then numbers, like TW-21." };
    case "BAD_NAME":
      return { name: "Enter a tool name, up to 60 characters." };
    case "FORBIDDEN":
      return { form: "Only a manager session can add tools. Sign in as Manager and try again." };
    case "NOT_SIGNED_IN":
      return { form: "You're signed out. Sign in again to add tools." };
    default:
      return { form: "The tool didn't save. Nothing changed. Try again in a moment." };
  }
}

/** Empty-field checks before calling the server (MS1 "fields empty"). */
export function emptyFieldErrors(name: string, code: string): AddToolErrors {
  const errors: AddToolErrors = {};
  if (!name.trim()) errors.name = "Enter a tool name.";
  if (!code.trim()) errors.code = "Enter a short code.";
  return errors;
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="flex items-start gap-2 text-sm font-bold text-destructive">
      <TriangleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}

/** The form body: labels, inputs, inline errors and the "Crew will see" preview. */
export function AddToolFields({
  name,
  code,
  errors = {},
  onNameChange,
  onCodeChange,
  disabled = false,
}: {
  name: string;
  code: string;
  errors?: AddToolErrors;
  onNameChange?: (value: string) => void;
  onCodeChange?: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const nameId = `${id}-name`;
  const codeId = `${id}-code`;
  const showPreview = Boolean(name.trim() && code.trim()) && !errors.code;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor={nameId} className="text-base font-bold">
          Tool name
        </Label>
        <Input
          id={nameId}
          name="name"
          value={name}
          onChange={onNameChange ? (event) => onNameChange(event.target.value) : undefined}
          readOnly={!onNameChange}
          placeholder="e.g. Torque wrench"
          maxLength={60}
          autoComplete="off"
          disabled={disabled}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? `${nameId}-error` : undefined}
          className="h-14 text-lg"
        />
        {errors.name ? <FieldError id={`${nameId}-error`}>{errors.name}</FieldError> : null}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={codeId} className="text-base font-bold">
          Short code
        </Label>
        <Input
          id={codeId}
          name="code"
          value={code}
          onChange={onCodeChange ? (event) => onCodeChange(event.target.value) : undefined}
          readOnly={!onCodeChange}
          placeholder="e.g. TW-21"
          maxLength={12}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          disabled={disabled}
          aria-invalid={errors.code ? true : undefined}
          aria-describedby={errors.code ? `${codeId}-error` : `${codeId}-hint`}
          className="h-14 text-lg"
        />
        {errors.code ? (
          <FieldError id={`${codeId}-error`}>{errors.code}</FieldError>
        ) : (
          <p id={`${codeId}-hint`} className="flex items-start gap-2 text-sm text-muted-foreground">
            <InfoIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
            Letters, a dash, then numbers. Shown on the tool tag.
          </p>
        )}
      </div>
      {showPreview ? (
        <div className="flex flex-wrap items-center gap-3 rounded-md bg-muted px-4 py-3">
          <span className="text-sm text-muted-foreground">Crew will see</span>
          <ToolTag code={displayCode(code)} />
          <span className="font-bold">{name.trim()}</span>
          <ToolStatusPill status="available" />
        </div>
      ) : null}
      {errors.form ? (
        <Alert variant="destructive">
          <TriangleAlertIcon aria-hidden />
          <AlertTitle>Couldn&apos;t add the tool</AlertTitle>
          <AlertDescription>{errors.form}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}

export function AddToolDialog({ onAdded }: { onAdded?: (toolId: string) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<AddToolErrors>({});
  const [pending, startTransition] = useTransition();

  function reset() {
    setName("");
    setCode("");
    setErrors({});
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const empty = emptyFieldErrors(name, code);
    if (empty.name || empty.code) {
      setErrors(empty);
      return;
    }
    startTransition(async () => {
      let result: ToolAdminResult;
      try {
        result = await addTool(code, name);
      } catch {
        result = { ok: false, code: "UNKNOWN" };
      }
      if (!result.ok) {
        setErrors(addToolErrors(result, code));
        return;
      }
      toast.success(`${result.tool.code} ${result.tool.name} added`, {
        description: "It's available to the crew now.",
      });
      onAdded?.(result.tool.id);
      reset();
      setOpen(false);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button size="lg" className="w-full md:w-auto">
          <PlusIcon aria-hidden className="size-5" /> Add tool
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="gap-6 p-6 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="type-display-xl">Add a tool</DialogTitle>
          <DialogDescription className="text-base">It shows as available to the crew right away.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
          <AddToolFields
            name={name}
            code={code}
            errors={errors}
            disabled={pending}
            onNameChange={(value) => {
              setName(value);
              setErrors((prev) => ({ ...prev, name: undefined, form: undefined }));
            }}
            onCodeChange={(value) => {
              setCode(value);
              setErrors((prev) => ({ ...prev, code: undefined, form: undefined }));
            }}
          />
          <div className="flex flex-row justify-end gap-3">
            <DialogClose asChild>
              <Button type="button" variant="outline" size="lg" disabled={pending}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" size="lg" disabled={pending} aria-busy={pending || undefined}>
              <PlusIcon aria-hidden className="size-5" /> {pending ? "Adding…" : "Add tool"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

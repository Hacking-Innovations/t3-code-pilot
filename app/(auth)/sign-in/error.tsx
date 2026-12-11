"use client";
/** /sign-in error boundary: getRoster() threw (database error). shadcn Alert + "Try again". */
import { LoadError } from "@/components/crew/load-error";
import { SignInScreen } from "./sign-in-screen";

export default function SignInError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <SignInScreen>
      <LoadError
        title="Names didn't load"
        description="Something went wrong on our side. Check your signal and try again."
        onRetry={retry}
      />
    </SignInScreen>
  );
}

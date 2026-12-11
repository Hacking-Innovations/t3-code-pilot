/**
 * /sign-in (Lane A; frames 03, 04, 14/S1, 19 + the first-run variant).
 * The name picker comes from sign_in_roster(). An empty roster shows first run.
 */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FirstRunForm } from "@/components/crew/first-run-form";
import { LoadError } from "@/components/crew/load-error";
import { SignInForm } from "@/components/crew/sign-in-form";
import { getSession } from "@/lib/auth/session";
import { getRoster } from "./roster";
import { SignInScreen } from "./sign-in-screen";

export const metadata: Metadata = { title: "Sign in · Tool Checkout" };

export default async function SignInPage() {
  const session = await getSession();
  if (session) redirect("/");

  const result = await getRoster();

  if (!result.ok) {
    return (
      <SignInScreen>
        <LoadError
          title="Names didn't load"
          description="Something went wrong on our side. Check your signal and try again."
        />
      </SignInScreen>
    );
  }

  if (result.roster.length === 0) {
    return (
      <SignInScreen footnote="Only the first person can do this. After that, the manager adds the crew.">
        <FirstRunForm />
      </SignInScreen>
    );
  }

  return (
    <SignInScreen footnote="Demo app. Pick your name from the list.">
      <SignInForm roster={result.roster} />
    </SignInScreen>
  );
}

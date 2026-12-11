/**
 * /sign-in (Lane A; frames 03, 04, 14/S1, 19 + the first-run variant).
 * The name picker comes from Lane B's getRoster() (sign_in_roster()). It throws
 * on a database error, so error.tsx shows instead; an empty list is first run.
 */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FirstRunForm } from "@/components/crew/first-run-form";
import { SignInForm } from "@/components/crew/sign-in-form";
import { getRoster, getSession } from "@/lib/auth/session";
import { SignInScreen } from "./sign-in-screen";

export const metadata: Metadata = { title: "Sign in · Tool Checkout" };

export default async function SignInPage() {
  const session = await getSession();
  if (session) redirect("/");

  const roster = await getRoster();

  if (roster.length === 0) {
    return (
      <SignInScreen footnote="Only the first person can do this. After that, the manager adds the crew.">
        <FirstRunForm />
      </SignInScreen>
    );
  }

  return (
    <SignInScreen footnote="Demo app. Pick your name from the list.">
      <SignInForm roster={roster} />
    </SignInScreen>
  );
}

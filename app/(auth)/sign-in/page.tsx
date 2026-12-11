/** OWNED BY LANE A (sign-in UI, frames 03, 04, 14/S1, 19 + first-run variant). Scaffold placeholder. */
import { Logo } from "@/components/shell/logo";
import { LanePlaceholder } from "@/components/scaffold/lane-placeholder";

export default function SignInPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-6">
      <Logo />
      <LanePlaceholder
        title="Sign in"
        lane="A"
        owner="crew screens"
        stories="1 (sign in), first-run variant; calls signIn / startFirstRun from lib/auth/actions.ts (Lane B)"
        frames="03, 04, 14 (S1), 19 (M01 manager sign-in desktop)"
      />
    </main>
  );
}

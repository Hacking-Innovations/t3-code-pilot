import type { Session } from "@/lib/contracts";
import { AvatarMenu } from "./avatar-menu";
import { Logo } from "./logo";
import { RolePill } from "./role-pill";

/** Top bar: logo (phone only; the sidebar carries it on desktop), avatar menu, role pill. */
export function TopBar({ session }: { session: Session }) {
  return (
    <header data-slot="top-bar" className="flex items-center gap-2 px-4 py-2 md:px-8">
      <Logo className="md:hidden" />
      <div className="ml-auto flex items-center gap-2">
        <AvatarMenu session={session} />
        <RolePill role={session.actingRole} />
      </div>
    </header>
  );
}

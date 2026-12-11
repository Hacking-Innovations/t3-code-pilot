import { ShieldIcon, UserIcon } from "lucide-react";
import type { ActingRole } from "@/lib/contracts";
import { cn } from "@/lib/utils";

/** Reads from session.actingRole (per session): a manager's crew-only session reads "Crew member". */
export function RolePill({ role, className }: { role: ActingRole; className?: string }) {
  const manager = role === "manager";
  const Icon = manager ? ShieldIcon : UserIcon;
  return (
    <span
      data-slot="role-pill"
      data-role={role}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold whitespace-nowrap",
        manager ? "bg-secondary text-secondary-foreground" : "bg-muted text-foreground",
        className,
      )}
    >
      <Icon aria-hidden className="size-4" />
      {manager ? "Manager" : "Crew member"}
    </span>
  );
}

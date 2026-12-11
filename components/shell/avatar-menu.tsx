"use client";
/** Initials avatar; its menu holds sign-out and, for managers, "Add a test crew member" (Q3). */
import Link from "next/link";
import { LogOutIcon, UserPlusIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { signOut } from "@/lib/auth/actions";
import type { Session } from "@/lib/contracts";
import { ADD_TEST_CREW_HREF } from "./nav-items";

export function AvatarMenu({ session }: { session: Session }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${session.displayName}: account menu`}
          className="flex size-target items-center justify-center rounded-full"
        >
          <Avatar className="size-11">
            <AvatarFallback className="bg-muted text-sm font-bold text-foreground">{session.initials}</AvatarFallback>
          </Avatar>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-64 flex-col gap-2 p-3">
        <p className="px-1 text-sm font-bold">{session.displayName}</p>
        {session.actingRole === "manager" ? (
          <Button asChild variant="ghost" className="justify-start">
            <Link href={ADD_TEST_CREW_HREF}>
              <UserPlusIcon aria-hidden /> Add a test crew member
            </Link>
          </Button>
        ) : null}
        <form action={signOut}>
          <Button type="submit" variant="outline" className="w-full justify-start">
            <LogOutIcon aria-hidden /> Sign out
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}

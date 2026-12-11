/**
 * Frame 13 "This page is for managers". Rendered by manager pages when
 * requireManager() fails. It carries no manager data. Owned by the scaffold.
 */
import Link from "next/link";
import { LockIcon, SearchIcon, ShieldIcon, WrenchIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function NoAccess() {
  return (
    <section data-slot="no-access" className="mx-auto flex w-full max-w-md flex-col items-center gap-6 py-8 text-center">
      <span aria-hidden className="flex size-24 items-center justify-center rounded-full bg-muted">
        <ShieldIcon className="size-10" strokeWidth={2.25} />
      </span>
      <h1 className="type-display-2xl">This page is for managers</h1>
      <p className="text-lg font-normal text-muted-foreground">
        You&apos;re signed in as a crew member, so there&apos;s nothing to show here. Ask a manager if you need to
        know who has a tool.
      </p>
      <Alert variant="muted" className="text-left">
        <LockIcon aria-hidden />
        <AlertTitle>You don&apos;t have access</AlertTitle>
        <AlertDescription>
          Manager pages are checked on the server. No names, due dates or history are sent to crew phones.
        </AlertDescription>
      </Alert>
      <div className="flex w-full flex-col gap-3">
        <Button asChild size="lg">
          <Link href="/my-tools">
            <WrenchIcon aria-hidden /> Go to My tools
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/find">
            <SearchIcon aria-hidden /> Find a tool
          </Link>
        </Button>
      </div>
    </section>
  );
}

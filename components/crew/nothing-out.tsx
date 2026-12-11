/** S4 empty state: "Nothing checked out" (frame 17). */
import Link from "next/link";
import { SearchIcon, WrenchIcon } from "lucide-react";
import { EmptyState } from "@/components/brand/empty-state";
import { Button } from "@/components/ui/button";

export function NothingOut() {
  return (
    <EmptyState
      icon={WrenchIcon}
      title="Nothing checked out"
      description="Tools you check out show up here with their due dates."
      action={
        <Button asChild className="mx-auto">
          <Link href="/find">
            <SearchIcon aria-hidden /> Find a tool
          </Link>
        </Button>
      }
    />
  );
}

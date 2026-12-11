import Link from "next/link";
import { WrenchIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className, subtitle }: { className?: string; subtitle?: string }) {
  return (
    <Link href="/" className={cn("flex min-h-target items-center gap-3 rounded-md", className)}>
      <span aria-hidden className="flex size-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <WrenchIcon className="size-5" strokeWidth={2.5} />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-sm font-bold tracking-[0.18em] uppercase">Tool checkout</span>
        {subtitle ? <span className="text-xs opacity-80">{subtitle}</span> : null}
      </span>
    </Link>
  );
}

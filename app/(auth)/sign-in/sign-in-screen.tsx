/**
 * Sign-in layout. Phone (frames 03, 04, 14): big title on white.
 * Desktop lg+ (frame 19, M01): ink panel on the left, form on the right.
 */
import { WrenchIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ToolTag } from "@/components/brand/tool-tag";
import { appEnv } from "@/components/brand/demo-banner";

export function SignInScreen({ children, footnote }: { children: ReactNode; footnote?: string }) {
  const demo = appEnv() === "demo";
  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      {/* Desktop brand panel (frame 19) */}
      <aside className="hidden flex-col justify-between bg-secondary p-12 text-secondary-foreground lg:flex lg:w-[44%]">
        <div className="flex items-center gap-4">
          <span aria-hidden className="flex size-12 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <WrenchIcon className="size-6" strokeWidth={2.5} />
          </span>
          <span className="text-lg font-bold tracking-[0.18em] uppercase">Tool checkout</span>
        </div>
        <div className="flex flex-col gap-4">
          <p className="font-display text-5xl leading-[1.05] font-black">
            Out, back,
            <br />
            and who has what.
          </p>
          <p className="text-lg">One place for the yard.{demo ? " Demo data only." : null}</p>
        </div>
        <div aria-hidden className="flex gap-3">
          <ToolTag code="IW-12" size="lg" />
          <ToolTag code="PT-04" size="lg" />
          <ToolTag code="LL-03" size="lg" />
        </div>
      </aside>

      <main className="flex flex-1 justify-center px-4 py-8 lg:items-center lg:px-12">
        <div className="flex w-full max-w-md flex-col gap-8">
          {/* Phone header (frame 03) */}
          <header className="flex flex-col gap-5 lg:hidden">
            <span aria-hidden className="flex size-14 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <WrenchIcon className="size-7" strokeWidth={2.5} />
            </span>
            <div className="flex flex-col gap-3">
              <h1 className="font-display text-5xl leading-[1.05] font-black">
                Tool
                <br />
                Checkout
              </h1>
              <p className="text-lg text-muted-foreground">Check tools out and back in from the yard.</p>
            </div>
          </header>
          {/* Desktop header (frame 19) */}
          <header className="hidden flex-col gap-2 lg:flex">
            <p className="type-caps tracking-[0.14em] text-muted-foreground">Sign in</p>
            <h1 className="type-display-3xl">Welcome back</h1>
            <p className="text-lg text-muted-foreground">Pick your name and role. Managers get the crew tools too.</p>
          </header>

          {children}

          {footnote ? <p className="text-base text-muted-foreground">{footnote}</p> : null}
        </div>
      </main>
    </div>
  );
}

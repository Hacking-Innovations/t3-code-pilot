/**
 * Placeholder body for scaffold route stubs. Each page says which lane owns it.
 * Owned by the scaffold; lanes stop using it when they build their page.
 */
import { ConstructionIcon } from "lucide-react";

export interface LanePlaceholderProps {
  title: string;
  lane: "A" | "B" | "C" | "D";
  owner: string;
  stories?: string;
  frames?: string;
}

export function LanePlaceholder({ title, lane, owner, stories, frames }: LanePlaceholderProps) {
  return (
    <section data-slot="lane-placeholder" data-lane={lane} className="flex flex-col gap-4 py-4">
      <h1 className="type-display-2xl md:type-display-3xl">{title}</h1>
      <div className="flex items-start gap-3 rounded-md border-2 border-dashed border-input bg-muted p-4">
        <ConstructionIcon aria-hidden className="mt-0.5 size-5 shrink-0" />
        <div className="flex flex-col gap-1">
          <p className="font-bold">
            Placeholder · Lane {lane} ({owner}) builds this page.
          </p>
          {stories ? <p className="text-sm">Stories: {stories}</p> : null}
          {frames ? <p className="text-sm">Paper frames: {frames}</p> : null}
        </div>
      </div>
    </section>
  );
}

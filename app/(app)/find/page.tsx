/** /find — crew Find a tool (Lane A; stories 2, 3, 6; frames 05–08, 10, 15, 16). */
import type { Metadata } from "next";
import { FindView } from "@/components/crew/find-view";
import { FindHeader, FindLoadError } from "@/components/crew/find-states";
import { getCrewTools } from "@/lib/queries/crew";
import { yardToday } from "@/lib/dates";

export const metadata: Metadata = { title: "Find a tool · Tool Checkout" };

export default async function FindPage() {
  const result = await getCrewTools();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <FindHeader />
      {result.ok ? (
        <FindView tools={result.data} today={yardToday()} loadedAt={result.loadedAt} />
      ) : (
        <FindLoadError />
      )}
    </div>
  );
}

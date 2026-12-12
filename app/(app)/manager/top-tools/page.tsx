import { ChartBarIcon } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/brand/empty-state";
import { NoAccess } from "@/components/brand/no-access";
import { ToolTag } from "@/components/brand/tool-tag";
import { PageHeader } from "@/components/manager/common";
import { requireManager } from "@/lib/auth/require-manager";
import { formatMonth, yardToday } from "@/lib/dates";
import { getToolHistory, getToolsAdmin, getYardToday } from "@/lib/queries/manager";

async function topTools() {
  const [tools, today] = await Promise.all([getToolsAdmin(), getYardToday()]);
  const month = today.slice(0, 7);
  // Skip histories that cannot contain a checkout this month. A recent return
  // or retirement also moves a tool, so only checkout events count below.
  const candidates = tools.filter(
    (tool) => tool.timesOut > 0 && yardToday(new Date(tool.lastMovedAt)) >= `${month}-01`,
  );
  const rows = await Promise.all(
    candidates.map(async (tool) => {
      const { events } = await getToolHistory(tool.id);
      const count = events.filter(
        (event) => event.event === "checked_out" && yardToday(new Date(event.eventAt)).startsWith(month),
      ).length;
      return { tool, count };
    }),
  );
  const ranked = rows
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count || a.tool.code.localeCompare(b.tool.code));
  return { today, ranked };
}

export default async function Page() {
  const access = await requireManager();
  if (!access.ok) return <NoAccess />;

  const { today, ranked } = await topTools();
  return (
    <section className="flex flex-col">
      <PageHeader
        title="Top tools this month"
        subtitle={`${formatMonth(today)} · Includes tools already returned.`}
        subtitleOnPhone
      />
      {ranked.length === 0 ? (
        <EmptyState
          icon={ChartBarIcon}
          title="No checkouts yet this month"
          description="Tools will appear here as soon as the crew checks them out."
        />
      ) : (
        <ol className="divide-y divide-border rounded-xl border-2 border-border">
          {ranked.map(({ tool, count }) => (
            <li key={tool.id} className="flex flex-col gap-2 px-4 py-3 md:px-5">
              <div className="flex items-center justify-between gap-3">
                <Link
                  href={`/manager/tools/${tool.id}/history`}
                  className="flex min-h-target min-w-0 flex-wrap items-center gap-2 font-bold hover:underline"
                >
                  <ToolTag code={tool.code} retired={tool.status === "retired"} />
                  <span className="wrap-anywhere">{tool.name}</span>
                </Link>
                <span className="shrink-0 font-bold whitespace-nowrap tabular-nums">
                  {count} {count === 1 ? "checkout" : "checkouts"}
                </span>
              </div>
              <div aria-hidden="true" className="h-3 rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-secondary"
                  style={{ width: `${(count / ranked[0].count) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

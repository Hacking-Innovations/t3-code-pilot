/** Tool tag + name + status Badge, as shown at the top of the check-out sheets. */
import { StatusBadge } from "@/components/brand/status-badge";
import { ToolTag } from "@/components/brand/tool-tag";
import type { ToolListItem } from "@/lib/contracts";

export function ToolHeading({ tool }: { tool: ToolListItem }) {
  return (
    <div data-slot="tool-heading" className="flex items-center gap-4">
      <ToolTag code={tool.code} size="lg" />
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        <p className="text-xl leading-tight font-bold">{tool.name}</p>
        <StatusBadge kind={tool.status} />
      </div>
    </div>
  );
}

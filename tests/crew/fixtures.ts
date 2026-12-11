import type { MyCheckout, RosterPerson, ToolListItem } from "@/lib/contracts";

export const TOOLS: ToolListItem[] = [
  { id: "t-ag", code: "AG-02", name: "Angle grinder", status: "available" },
  { id: "t-cd", code: "CD-07", name: "Cordless drill", status: "with_you" },
  { id: "t-cs", code: "CS-11", name: "Circular saw", status: "available" },
  { id: "t-hd", code: "HD-05", name: "Hammer drill", status: "checked_out" },
  { id: "t-id", code: "ID-08", name: "Impact driver", status: "checked_out" },
  { id: "t-iw", code: "IW-12", name: "Impact wrench", status: "available" },
];

export const ROSTER: RosterPerson[] = [
  { id: "p-alex", displayName: "Alex R.", initials: "AR", isManager: false },
  { id: "p-sam", displayName: "Sam K.", initials: "SK", isManager: false },
  { id: "p-jordan", displayName: "Jordan P.", initials: "JP", isManager: true },
];

export const TODAY = "2026-11-30";

export function checkout(overrides: Partial<MyCheckout> = {}): MyCheckout {
  return {
    id: "c-1",
    toolId: "t-cd",
    toolCode: "CD-07",
    toolName: "Cordless drill",
    checkedOutAt: "2026-11-20T16:00:00.000Z",
    dueOn: "2026-11-27",
    ...overrides,
  };
}

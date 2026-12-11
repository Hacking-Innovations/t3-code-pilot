import { ManagerLoading } from "@/components/manager/loading-state";

export default function Loading() {
  return <ManagerLoading title="Who has what" columns={["Tool", "Who has it", "Due back", "Status"]} search />;
}

import { ManagerLoading } from "@/components/manager/loading-state";

export default function Loading() {
  return <ManagerLoading title="Overdue" columns={["Tool", "Who has it", "Was due", "How late"]} />;
}

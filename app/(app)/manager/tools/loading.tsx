import { ManagerLoading } from "@/components/manager/loading-state";

export default function Loading() {
  return <ManagerLoading title="Tools" columns={["Tool", "Status", "Who has it", "Last moved"]} search />;
}

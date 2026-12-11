import { ManagerLoading } from "@/components/manager/loading-state";

export default function Loading() {
  return <ManagerLoading title="Tool history" columns={["When", "What", "Who"]} />;
}

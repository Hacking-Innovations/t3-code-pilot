import { ManagerLoading } from "@/components/manager/loading-state";

export default function Loading() {
  return <ManagerLoading title="Top tools this month" columns={["Tool", "Checkouts"]} />;
}

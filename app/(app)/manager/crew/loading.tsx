import { ManagerLoading } from "@/components/manager/loading-state";

export default function Loading() {
  return <ManagerLoading title="Crew" columns={["Name", "Role"]} rows={3} />;
}

"use client";
import { ManagerError } from "@/components/manager/error-state";

export default function ManagerErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return <ManagerError title="Top tools this month" what="this month's checkouts" retry={retry} />;
}

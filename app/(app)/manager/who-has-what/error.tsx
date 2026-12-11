"use client";
import { ManagerError } from "@/components/manager/error-state";

export default function ManagerErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return <ManagerError title="Who has what" what="who has what" retry={retry} />;
}

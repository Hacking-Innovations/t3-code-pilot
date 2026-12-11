"use client";
import { ManagerError } from "@/components/manager/error-state";

export default function ManagerErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return <ManagerError title="Tool history" what="this tool's history" retry={retry} />;
}

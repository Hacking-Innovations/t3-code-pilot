"use client";
import { ManagerError } from "@/components/manager/error-state";

export default function ManagerErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return <ManagerError title="Crew" what="the crew" retry={retry} />;
}

import { FindHeader, FindLoading } from "@/components/crew/find-states";

export default function FindLoadingPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <FindHeader />
      <FindLoading />
    </div>
  );
}

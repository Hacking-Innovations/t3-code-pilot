import { MyToolsHeader, MyToolsLoading } from "@/components/crew/my-tools-states";

export default function MyToolsLoadingPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 md:mx-0">
      <MyToolsHeader />
      <MyToolsLoading />
    </div>
  );
}

/** S1 loading: the sign-in shell while the name list loads. */
import { Skeleton } from "@/components/ui/skeleton";
import { SignInScreen } from "./sign-in-screen";

export default function SignInLoading() {
  return (
    <SignInScreen>
      <div aria-busy="true" aria-label="Loading names" className="flex flex-col gap-5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full bg-accent" />
      </div>
    </SignInScreen>
  );
}

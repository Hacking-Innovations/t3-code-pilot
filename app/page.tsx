/** `/` redirects by session: anon → /sign-in, crew → /find, manager → /manager/who-has-what. */
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";

export default async function Home() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  redirect(session.actingRole === "manager" ? "/manager/who-has-what" : "/find");
}

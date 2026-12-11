import "./mocks";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TopBar } from "@/components/shell/top-bar";
import { getSession } from "@/lib/auth/session";
import { ok, tableFake, userClientFake } from "./fakes";
import { setClients } from "./mocks";

async function pillFor(id: string, name: string, initials: string, actingRole: "crew" | "manager") {
  const people = tableFake({ row: ok({ id, display_name: name, initials }) });
  setClients(userClientFake({ claims: { sub: id }, people, rpc: { my_acting_role: ok(actingRole) } }));
  const session = await getSession();
  if (!session) throw new Error("expected a session");
  const html = renderToStaticMarkup(<TopBar session={session} />);
  const pill = /<span[^>]*data-slot="role-pill"[^>]*>([\s\S]*?)<\/span>/.exec(html)?.[1] ?? "";
  return pill.replace(/<[^>]+>/g, "");
}

describe("role pill follows the session's acting role", () => {
  it("crew → Crew member", async () => {
    expect(await pillFor("0d000000-0000-4000-8000-000000000001", "Alex R.", "AR", "crew")).toBe("Crew member");
  });

  it("manager in a crew-only session → Crew member", async () => {
    expect(await pillFor("0d000000-0000-4000-8000-000000000003", "Jordan P.", "JP", "crew")).toBe("Crew member");
  });

  it("manager session → Manager", async () => {
    expect(await pillFor("0d000000-0000-4000-8000-000000000003", "Jordan P.", "JP", "manager")).toBe("Manager");
  });
});

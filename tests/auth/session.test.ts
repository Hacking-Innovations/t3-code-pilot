import "./mocks";
import { beforeEach, describe, expect, it } from "vitest";
import { requireManager } from "@/lib/auth/require-manager";
import { getSession } from "@/lib/auth/session";
import { fail, ok, tableFake, userClientFake } from "./fakes";
import { setClients } from "./mocks";

const JORDAN = "0d000000-0000-4000-8000-000000000003";
const ALEX = "0d000000-0000-4000-8000-000000000001";

function signedInAs(id: string, displayName: string, initials: string, actingRole: "crew" | "manager") {
  const people = tableFake({ row: ok({ id, display_name: displayName, initials }) });
  const user = userClientFake({ claims: { sub: id, session_id: "s" }, people, rpc: { my_acting_role: ok(actingRole) } });
  setClients(user);
  return { user, people };
}

beforeEach(() => setClients(userClientFake()));

describe("getSession", () => {
  it("returns null with no claims (signed out)", async () => {
    setClients(userClientFake({ claims: null }));
    expect(await getSession()).toBeNull();
  });

  it("returns null when the user has no people row (e.g. an orphan auth user)", async () => {
    setClients(
      userClientFake({ claims: { sub: ALEX }, people: tableFake({ row: ok(null) }), rpc: { my_acting_role: ok("crew") } }),
    );
    expect(await getSession()).toBeNull();
  });

  it("reads the own people row by the verified sub", async () => {
    const { people } = signedInAs(ALEX, "Alex R.", "AR", "crew");
    await getSession();
    expect(people.eq).toHaveBeenCalledWith("id", ALEX);
  });

  it("is manager when my_acting_role() says 'manager'", async () => {
    signedInAs(JORDAN, "Jordan P.", "JP", "manager");
    expect(await getSession()).toEqual({
      personId: JORDAN,
      displayName: "Jordan P.",
      initials: "JP",
      actingRole: "manager",
    });
  });

  it("is crew for a manager in a crew-only session (my_acting_role() = 'crew')", async () => {
    signedInAs(JORDAN, "Jordan P.", "JP", "crew");
    expect((await getSession())?.actingRole).toBe("crew");
  });

  it("fails closed to crew when my_acting_role() errors", async () => {
    const people = tableFake({ row: ok({ id: JORDAN, display_name: "Jordan P.", initials: "JP" }) });
    setClients(userClientFake({ claims: { sub: JORDAN }, people, rpc: { my_acting_role: fail("boom", "XX000") } }));
    expect((await getSession())?.actingRole).toBe("crew");
  });
});

describe("requireManager", () => {
  it("is ok only for a manager session", async () => {
    signedInAs(JORDAN, "Jordan P.", "JP", "manager");
    const result = await requireManager();
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.session.personId).toBe(JORDAN);
  });

  it("refuses a crew session", async () => {
    signedInAs(ALEX, "Alex R.", "AR", "crew");
    expect(await requireManager()).toEqual({ ok: false });
  });

  it("refuses a manager signed in as crew", async () => {
    signedInAs(JORDAN, "Jordan P.", "JP", "crew");
    expect(await requireManager()).toEqual({ ok: false });
  });

  it("refuses when signed out", async () => {
    setClients(userClientFake({ claims: null }));
    expect(await requireManager()).toEqual({ ok: false });
  });
});

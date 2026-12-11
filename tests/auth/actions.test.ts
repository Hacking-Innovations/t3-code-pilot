import "./mocks";
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addCrewMember, signIn, signOut, startFirstRun } from "@/lib/auth/actions";
import { adminClientFake, fail, fakeAccessToken, ok, tableFake, userClientFake } from "./fakes";
import { setClients } from "./mocks";

const ALEX = "0d000000-0000-4000-8000-000000000001";
const JORDAN = "0d000000-0000-4000-8000-000000000003";
const SESSION_ID = "5e550000-0000-4000-8000-0000000000aa";

const alexRow = { id: ALEX, display_name: "Alex R.", initials: "AR", is_manager: false };
const jordanRow = { id: JORDAN, display_name: "Jordan P.", initials: "JP", is_manager: true };

/** A cookie client whose verifyOtp returns a session for `userId`. */
function verifyingUserClient(userId: string) {
  return userClientFake({
    verifyOtp: ok({ session: { access_token: fakeAccessToken({ sub: userId, session_id: SESSION_ID }) }, user: { id: userId } }),
  });
}

/** Signed-in cookie client for addCrewMember's requireManager(). */
function sessionClient(row: typeof jordanRow, actingRole: "crew" | "manager") {
  return userClientFake({
    claims: { sub: row.id },
    people: tableFake({ row: ok({ id: row.id, display_name: row.display_name, initials: row.initials }) }),
    rpc: { my_acting_role: ok(actingRole) },
  });
}

beforeEach(() => {
  vi.mocked(revalidatePath).mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("signIn", () => {
  it("refuses manager for a crew person (NOT_A_MANAGER) without minting a login", async () => {
    const admin = adminClientFake({ people: tableFake({ row: ok(alexRow) }) });
    const user = verifyingUserClient(ALEX);
    setClients(user, admin);

    expect(await signIn(ALEX, "manager")).toEqual({ ok: false, code: "NOT_A_MANAGER" });
    expect(admin.auth.admin.generateLink).not.toHaveBeenCalled();
    expect(user.auth.verifyOtp).not.toHaveBeenCalled();
  });

  it("returns PERSON_NOT_FOUND when there is no people row", async () => {
    const admin = adminClientFake({ people: tableFake({ row: ok(null) }) });
    setClients(verifyingUserClient(ALEX), admin);
    expect(await signIn(ALEX, "crew")).toEqual({ ok: false, code: "PERSON_NOT_FOUND" });
    expect(admin.auth.admin.generateLink).not.toHaveBeenCalled();
  });

  it("returns PERSON_NOT_FOUND for a non-UUID id without touching Supabase", async () => {
    setClients(userClientFake());
    expect(await signIn("not-a-uuid", "crew")).toEqual({ ok: false, code: "PERSON_NOT_FOUND" });
  });

  it("success: exchanges the one-time token and records the session's acting role", async () => {
    const appSessions = tableFake();
    const admin = adminClientFake({ people: tableFake({ row: ok(jordanRow) }), appSessions });
    const user = verifyingUserClient(JORDAN);
    setClients(user, admin);

    const result = await signIn(JORDAN, "crew");

    expect(result).toEqual({
      ok: true,
      session: { personId: JORDAN, displayName: "Jordan P.", initials: "JP", actingRole: "crew" },
    });
    expect(admin.auth.admin.generateLink).toHaveBeenCalledWith({ type: "magiclink", email: `${JORDAN}@people.invalid` });
    expect(user.auth.verifyOtp).toHaveBeenCalledWith({ type: "email", token_hash: `hash-for-${JORDAN}@people.invalid` });
    expect(appSessions.insert).toHaveBeenCalledWith({ session_id: SESSION_ID, person_id: JORDAN, acting_role: "crew" });
    expect(user.auth.signOut).not.toHaveBeenCalled();
  });

  it("signs the new session out and returns UNKNOWN when the app_sessions insert fails", async () => {
    const appSessions = tableFake({ insert: fail("insert failed", "23503") });
    const admin = adminClientFake({ people: tableFake({ row: ok(jordanRow) }), appSessions });
    const user = verifyingUserClient(JORDAN);
    setClients(user, admin);

    expect(await signIn(JORDAN, "manager")).toEqual({ ok: false, code: "UNKNOWN" });
    expect(user.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("returns UNKNOWN (and never throws) when verifyOtp fails", async () => {
    const admin = adminClientFake({ people: tableFake({ row: ok(alexRow) }) });
    setClients(userClientFake({ verifyOtp: { data: { session: null, user: null }, error: { message: "otp" } } }), admin);
    expect(await signIn(ALEX, "crew")).toEqual({ ok: false, code: "UNKNOWN" });
  });
});

describe("startFirstRun (only while the roster is empty)", () => {
  it("returns ROSTER_NOT_EMPTY without creating an auth user when the roster has people", async () => {
    const admin = adminClientFake({ rpc: { sign_in_roster: ok([{ id: ALEX, display_name: "Alex R.", initials: "AR", is_manager: false }]) } });
    setClients(userClientFake(), admin);

    expect(await startFirstRun("Johnny")).toEqual({ ok: false, code: "ROSTER_NOT_EMPTY" });
    expect(admin.auth.admin.createUser).not.toHaveBeenCalled();
    expect(admin.rpc).not.toHaveBeenCalledWith("create_first_manager", expect.anything());
  });

  it("deletes the just-created auth user when create_first_manager loses the race", async () => {
    const admin = adminClientFake({
      rpc: { sign_in_roster: ok([]), create_first_manager: fail("ROSTER_NOT_EMPTY") },
    });
    setClients(userClientFake(), admin);

    expect(await startFirstRun("Johnny")).toEqual({ ok: false, code: "ROSTER_NOT_EMPTY" });
    const createdId = admin.auth.admin.createUser.mock.calls[0]![0].id;
    expect(admin.auth.admin.deleteUser).toHaveBeenCalledTimes(1);
    expect(admin.auth.admin.deleteUser).toHaveBeenCalledWith(createdId);
  });

  it("returns UNKNOWN and logs the orphan id when cleanup fails", async () => {
    const admin = adminClientFake({
      rpc: { sign_in_roster: ok([]), create_first_manager: fail("ROSTER_NOT_EMPTY") },
      deleteUser: { data: { user: null }, error: { message: "nope" } },
    });
    setClients(userClientFake(), admin);

    expect(await startFirstRun("Johnny")).toEqual({ ok: false, code: "UNKNOWN" });
    const createdId = admin.auth.admin.createUser.mock.calls[0]![0].id;
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining(createdId));
  });

  it("rejects a blank or too-long name before doing anything", async () => {
    const admin = adminClientFake();
    setClients(userClientFake(), admin);
    expect(await startFirstRun("   ")).toEqual({ ok: false, code: "INVALID_NAME" });
    expect(await startFirstRun("x".repeat(41))).toEqual({ ok: false, code: "INVALID_NAME" });
    expect(admin.rpc).not.toHaveBeenCalled();
  });

  it("success: creates the synthetic auth user, the first manager, and signs in as manager", async () => {
    let newId = "";
    const appSessions = tableFake();
    const people = tableFake();
    const admin = adminClientFake({ people, appSessions, rpc: { sign_in_roster: ok([]) } });
    admin.auth.admin.createUser.mockImplementation(async (attrs) => {
      newId = attrs.id;
      people.maybeSingle.mockResolvedValue(ok({ id: newId, display_name: "Johnny", initials: "J", is_manager: true }));
      return ok({ user: { id: attrs.id } });
    });
    admin.rpc.mockImplementation(async (fn: string) =>
      fn === "sign_in_roster" ? ok([]) : ok({ id: newId, display_name: "Johnny", initials: "J", is_manager: true }),
    );
    const user = userClientFake();
    user.auth.verifyOtp.mockImplementation(async () =>
      ok({ session: { access_token: fakeAccessToken({ sub: newId, session_id: SESSION_ID }) }, user: { id: newId } }),
    );
    setClients(user, admin);

    const result = await startFirstRun("  Johnny  ");

    expect(admin.auth.admin.createUser).toHaveBeenCalledWith({ id: newId, email: `${newId}@people.invalid`, email_confirm: true });
    expect(admin.rpc).toHaveBeenCalledWith("create_first_manager", { p_person_id: newId, p_display_name: "Johnny" });
    expect(appSessions.insert).toHaveBeenCalledWith({ session_id: SESSION_ID, person_id: newId, acting_role: "manager" });
    expect(result).toEqual({
      ok: true,
      session: { personId: newId, displayName: "Johnny", initials: "J", actingRole: "manager" },
    });
    expect(admin.auth.admin.deleteUser).not.toHaveBeenCalled();
  });
});

describe("addCrewMember", () => {
  it("returns FORBIDDEN for a crew session without creating an auth user", async () => {
    const admin = adminClientFake();
    setClients(sessionClient(alexRow, "crew"), admin);
    expect(await addCrewMember("Casey")).toEqual({ ok: false, code: "FORBIDDEN" });
    expect(admin.auth.admin.createUser).not.toHaveBeenCalled();
  });

  it("returns FORBIDDEN for a manager signed in as crew", async () => {
    const admin = adminClientFake();
    setClients(sessionClient(jordanRow, "crew"), admin);
    expect(await addCrewMember("Casey")).toEqual({ ok: false, code: "FORBIDDEN" });
    expect(admin.auth.admin.createUser).not.toHaveBeenCalled();
  });

  it("NAME_TAKEN deletes the just-created auth user", async () => {
    const admin = adminClientFake({ rpc: { add_crew_person: fail("NAME_TAKEN") } });
    setClients(sessionClient(jordanRow, "manager"), admin);

    expect(await addCrewMember("alex r.")).toEqual({ ok: false, code: "NAME_TAKEN" });
    const createdId = admin.auth.admin.createUser.mock.calls[0]![0].id;
    expect(admin.auth.admin.deleteUser).toHaveBeenCalledWith(createdId);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("success: adds a crew person as the signed-in manager and revalidates the crew list", async () => {
    const admin = adminClientFake();
    admin.rpc.mockImplementation(async (fn: string, args?: unknown) => {
      const a = args as { p_person_id: string; p_display_name: string };
      return fn === "add_crew_person" ? ok({ id: a.p_person_id, display_name: a.p_display_name, initials: "CM", is_manager: false }) : fail("x");
    });
    setClients(sessionClient(jordanRow, "manager"), admin);

    const result = await addCrewMember(" Casey M. ");

    const createdId = admin.auth.admin.createUser.mock.calls[0]![0].id;
    expect(admin.rpc).toHaveBeenCalledWith("add_crew_person", {
      p_person_id: createdId,
      p_display_name: "Casey M.",
      p_added_by: JORDAN,
    });
    expect(result).toEqual({ ok: true, person: { id: createdId, displayName: "Casey M.", initials: "CM", isManager: false } });
    expect(revalidatePath).toHaveBeenCalledWith("/manager/crew");
    expect(admin.auth.admin.deleteUser).not.toHaveBeenCalled();
  });
});

describe("signOut", () => {
  it("signs out this device only and redirects to /sign-in", async () => {
    const user = userClientFake();
    setClients(user);
    await expect(signOut()).rejects.toThrow("NEXT_REDIRECT");
    expect(user.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });
});

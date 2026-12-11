import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RolePill } from "@/components/shell/role-pill";
import { roleLabel, signInErrorCopy, validateFirstRunName, validateSignIn } from "@/components/crew/logic";
import { ROSTER } from "./fixtures";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/auth/actions", () => ({ signIn: vi.fn(), startFirstRun: vi.fn() }));

describe("sign-in validation", () => {
  it("no name picked → 'Pick your name' Alert and field error", () => {
    const errors = validateSignIn("", "crew", ROSTER);
    expect(errors.person).toBe("Pick your name.");
    expect(errors.alert).toEqual({ title: "Pick your name", description: "Choose a name from the list, then sign in." });
  });

  it("an id that's not on the roster is the same as no pick", () => {
    expect(validateSignIn("p-ghost", "crew", ROSTER).person).toBe("Pick your name.");
  });

  it("crew picking Manager → 'isn't a manager. Pick Crew member.'", () => {
    const errors = validateSignIn("p-alex", "manager", ROSTER);
    expect(errors.alert?.description).toBe("Alex R. isn't a manager. Pick Crew member.");
    expect(errors.role).toBe("Pick Crew member.");
  });

  it("valid picks have no errors (a manager may sign in as crew or manager)", () => {
    expect(validateSignIn("p-alex", "crew", ROSTER)).toEqual({});
    expect(validateSignIn("p-jordan", "crew", ROSTER)).toEqual({});
    expect(validateSignIn("p-jordan", "manager", ROSTER)).toEqual({});
  });

  it("maps server codes to plain copy, never a blank screen", () => {
    expect(signInErrorCopy("NOT_A_MANAGER", "Alex R.").alert?.description).toBe(
      "Alex R. isn't a manager. Pick Crew member.",
    );
    expect(signInErrorCopy("ROSTER_NOT_EMPTY").alert).toEqual({
      title: "Someone already set this up",
      description: "Pick your name.",
    });
    expect(signInErrorCopy("UNKNOWN").alert?.title).toBe("Sign-in didn't work");
  });

  it("first-run name must be 1–40 characters after trimming", () => {
    expect(validateFirstRunName("   ")).toBe("Type your name.");
    expect(validateFirstRunName("x".repeat(41))).toBe("Keep it under 40 characters.");
    expect(validateFirstRunName("  Jordan P. ")).toBeNull();
  });

  it("labels roster rows like frame 03", () => {
    expect(roleLabel(ROSTER[0])).toBe("Crew member");
    expect(roleLabel(ROSTER[2])).toBe("Manager and crew");
  });
});

describe("SignInForm", () => {
  it("renders name and role pickers with Crew member preselected", async () => {
    const { SignInForm } = await import("@/components/crew/sign-in-form");
    const html = renderToStaticMarkup(<SignInForm roster={ROSTER} />);
    expect(html).toContain("Your name");
    expect(html).toContain("I am signing in as");
    expect(html).toContain("Pick your name");
    expect(html).toContain("Crew member");
    expect(html).toContain("Sign in");
  });

  it("shows the 'Pick your name' Alert and marks the field invalid", async () => {
    const { SignInForm } = await import("@/components/crew/sign-in-form");
    const html = renderToStaticMarkup(
      <SignInForm roster={ROSTER} initialErrors={validateSignIn("", "crew", ROSTER)} />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("Choose a name from the list, then sign in.");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain("Pick your name.");
  });

  it("first-run form explains you'll be the manager", async () => {
    const { FirstRunForm } = await import("@/components/crew/first-run-form");
    const html = renderToStaticMarkup(<FirstRunForm />);
    expect(html).toContain("No one is set up yet");
    expect(html).toContain("You&#x27;ll be the manager.");
  });
});

describe("role pill", () => {
  it("reads Crew member for a crew session (incl. a manager's crew-only session)", () => {
    const html = renderToStaticMarkup(<RolePill role="crew" />);
    expect(html).toContain("Crew member");
    expect(html).not.toContain("Manager");
  });
  it("reads Manager for a manager session", () => {
    expect(renderToStaticMarkup(<RolePill role="manager" />)).toContain("Manager");
  });
});

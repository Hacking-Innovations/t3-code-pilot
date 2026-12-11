/**
 * Shared result contracts for server actions. Owned by the scaffold;
 * lanes code against these and never edit them.
 * Every action returns one of these and never throws to the client.
 */
import type { Session } from "./session";
import type { Checkout, CrewPerson, Tool } from "./tools";

/** lib/actions/checkout.ts → checkoutTool() (Lane D) */
export type CheckoutErrorCode =
  | "ALREADY_CHECKED_OUT"
  | "ALREADY_YOURS"
  | "TOOL_RETIRED"
  | "BAD_DATE"
  | "NOT_SIGNED_IN"
  | "UNKNOWN";

export type CheckoutResult =
  | { ok: true; checkout: Checkout }
  | { ok: false; code: CheckoutErrorCode };

/** lib/actions/checkin.ts → checkinTool() (Lane A) */
export type CheckinErrorCode = "NOT_YOURS" | "NOT_SIGNED_IN" | "UNKNOWN";

export type CheckinResult =
  | { ok: true; checkout: Checkout }
  | { ok: false; code: CheckinErrorCode };

/** lib/auth/actions.ts → signIn() / startFirstRun() (Lane B) */
export type SignInErrorCode =
  | "NOT_A_MANAGER"
  | "ROSTER_NOT_EMPTY"
  | "PERSON_NOT_FOUND"
  | "INVALID_NAME"
  | "UNKNOWN";

export type SignInResult =
  | { ok: true; session: Session }
  | { ok: false; code: SignInErrorCode };

/** lib/actions/tools.ts → addTool() / retireTool() (Lane B) */
export type ToolAdminErrorCode =
  | "FORBIDDEN"
  | "CODE_TAKEN"
  | "BAD_CODE"
  | "BAD_NAME"
  | "TOOL_CHECKED_OUT"
  | "NOT_SIGNED_IN"
  | "UNKNOWN";

export type ToolAdminResult =
  | { ok: true; tool: Tool }
  | {
      ok: false;
      code: ToolAdminErrorCode;
      /** For CODE_TAKEN: the name of the tool already using the code ("already used by Impact wrench"). */
      takenByToolName?: string;
    };

/** lib/auth/actions.ts → addCrewMember() (Lane B) */
export type AddCrewErrorCode =
  | "NAME_TAKEN"
  | "FORBIDDEN"
  | "INVALID_NAME"
  | "UNKNOWN";

export type AddCrewResult =
  | { ok: true; person: CrewPerson }
  | { ok: false; code: AddCrewErrorCode };

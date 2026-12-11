/** Shared contract. Owned by the scaffold; lanes code against it and never edit it. */

export type ActingRole = "crew" | "manager";

/**
 * The signed-in person for this browser session.
 * `actingRole` is per session (app_sessions, keyed by the JWT session_id):
 * a manager who signed in as "Crew member" has actingRole "crew".
 */
export interface Session {
  personId: string;
  displayName: string;
  initials: string;
  actingRole: ActingRole;
}

/** One row of the sign-in name picker (sign_in_roster()). */
export interface RosterPerson {
  id: string;
  displayName: string;
  initials: string;
  isManager: boolean;
}

/** Strings that mean manager data or manager controls leaked into a crew payload. */
export const ADMIN_CONTROL_SNIPPETS = [
  "Add tool",
  "Retire tool",
  "Add a test crew member",
  "days late",
] as const;

export const MANAGER_PATHS = [
  "/manager/who-has-what",
  "/manager/overdue",
  "/manager/top-tools",
  "/manager/tools",
  "/manager/tools/0d000000-0000-4000-8000-0000000a0009/history",
  "/manager/crew",
  "/manager/people/new",
] as const;

export function payloadProblems(text: string, otherNames: readonly string[]): string[] {
  const problems: string[] = [];
  for (const name of otherNames) {
    if (text.includes(name)) problems.push(`other person ${name}`);
  }
  for (const snippet of ADMIN_CONTROL_SNIPPETS) {
    if (text.includes(snippet)) problems.push(`admin content "${snippet}"`);
  }
  return problems;
}

export const NO_ACCESS = "This page is for managers";

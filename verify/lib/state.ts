import type { Browser } from "playwright";
import type { RuntimeEnv } from "./env";
import type { HolderName } from "./people";
import { CheckError } from "./report";

export interface AddEvidence {
  code: string;
  name: string;
  showedAvailable: boolean;
  savedUppercase: boolean;
}

export interface VerifyState {
  toolName: string;
  add: AddEvidence | null;
  holder: HolderName | null;
  retired: boolean;
}

export interface CheckCtx {
  browser: Browser;
  baseUrl: string;
  env: RuntimeEnv;
  state: VerifyState;
}

export function createState(): VerifyState {
  return { toolName: "Verify fixture", add: null, holder: null, retired: false };
}

export function requireTool(ctx: CheckCtx): AddEvidence {
  if (!ctx.state.add) throw new CheckError("Throwaway tool was not created");
  return ctx.state.add;
}

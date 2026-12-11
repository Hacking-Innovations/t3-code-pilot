export interface RuntimeEnv {
  supabaseUrl: string;
  anonKey: string;
  /** Bundle scan only. Never print or send this. */
  serviceRoleKey: string;
}

const REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;

export type EnvSource = { readonly [name: string]: string | undefined };

export function missingEnv(env: EnvSource): string[] {
  return REQUIRED.filter((name) => {
    const value = env[name];
    return typeof value !== "string" || value.trim() === "";
  });
}

export function readRuntimeEnv(env: EnvSource): RuntimeEnv {
  const missing = missingEnv(env);
  if (missing.length > 0) {
    throw new Error(`Missing env: ${missing.join(", ")}`);
  }
  return {
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL!.trim().replace(/\/$/, ""),
    anonKey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim(),
    serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
  };
}

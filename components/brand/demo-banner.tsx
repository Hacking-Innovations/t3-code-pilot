/**
 * Environment banner: a thin ink strip on every page, above the shell.
 * It cannot be dismissed. Reads NEXT_PUBLIC_APP_ENV (demo | live).
 * Owned by the scaffold.
 */
export function appEnv(): "demo" | "live" {
  return process.env.NEXT_PUBLIC_APP_ENV === "live" ? "live" : "demo";
}

export function DemoBanner() {
  const env = appEnv();
  return (
    <div
      data-slot="env-banner"
      data-env={env}
      role="note"
      className="w-full bg-secondary px-4 py-1 text-center text-xs font-bold text-secondary-foreground"
    >
      {env === "live" ? "Test app, not a real tool crib." : "Demo data only. Test app, not a real tool crib."}
    </div>
  );
}

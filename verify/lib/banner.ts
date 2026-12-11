export type AppEnv = "demo" | "live";

/**
 * Read NEXT_PUBLIC_APP_ENV from the root banner.
 * The banner is server-rendered as data-slot="env-banner" data-env="demo|live".
 */
export function envFromHtml(html: string): AppEnv | null {
  const tag = html.match(/<[^>]*data-slot=["']env-banner["'][^>]*>/i);
  if (!tag) return null;
  const env = tag[0].match(/data-env=["'](demo|live)["']/);
  if (!env) return null;
  return env[1] === "live" ? "live" : "demo";
}

export function liveRefusalMessage(): string {
  return "REFUSED: this app reports NEXT_PUBLIC_APP_ENV=live. Verify runs on demo previews only.";
}

export function unknownEnvMessage(): string {
  return "REFUSED: the environment banner did not report data-env. Verify will not run without proof this is not live.";
}

export interface ParsedArgs {
  help: boolean;
  baseUrl?: string;
}

export function helpText(): string {
  return [
    "Usage: pnpm verify --base-url <preview-url>",
    "",
    "Run the 12 Tool Checkout checks against a demo preview.",
    "The script refuses a base URL whose app reports NEXT_PUBLIC_APP_ENV=live.",
    "",
    "Options:",
    "  --base-url <url>   Preview origin, for example https://your-preview.example",
    "  --help             Show this help and exit",
    "",
    "Environment (set at run time; never commit values):",
    "  NEXT_PUBLIC_SUPABASE_URL",
    "  NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "  SUPABASE_SERVICE_ROLE_KEY",
    "",
    "SUPABASE_SERVICE_ROLE_KEY is read only to confirm it is absent from client",
    "bundles. The script never prints it and never sends it to the app or the API.",
  ].join("\n");
}

export function parseArgs(argv: string[]): ParsedArgs {
  let help = false;
  let baseUrl: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
      continue;
    }
    if (arg === "--base-url") {
      const value = argv[++i];
      if (!value || value.startsWith("--")) throw new Error("--base-url needs a URL");
      baseUrl = value;
      continue;
    }
    if (arg.startsWith("--base-url=")) {
      const value = arg.slice("--base-url=".length);
      if (!value) throw new Error("--base-url needs a URL");
      baseUrl = value;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }
  return { help, baseUrl };
}

/** Origin only, no trailing slash, http(s) only. */
export function normalizeBaseUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error("--base-url is not a URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("--base-url must be http or https");
  }
  url.hash = "";
  url.search = "";
  const text = url.toString();
  return text.endsWith("/") ? text.slice(0, -1) : text;
}

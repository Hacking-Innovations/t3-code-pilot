/**
 * ############################################################################
 * ##                                                                        ##
 * ##   DEMO DATA ONLY — t3-code-pilot-demo — never run against any other    ##
 * ##   project. NEVER run against t3-code-pilot-live. NEVER run in CI.      ##
 * ##                                                                        ##
 * ############################################################################
 *
 * Creates the three demo auth users (plan §2.6) that supabase/seed/DEMO-ONLY-seed.sql
 * then gives people rows. This script creates auth users ONLY; it inserts no
 * people, tools or checkouts, and it never deletes anything.
 *
 *   Alex R.   0d000000-0000-4000-8000-000000000001  (crew)
 *   Sam K.    0d000000-0000-4000-8000-000000000002  (crew)
 *   Jordan P. 0d000000-0000-4000-8000-000000000003  (manager + crew; set by the SQL seed)
 *
 * Each gets the synthetic, non-deliverable address `<id>@people.invalid` and
 * email_confirm = true. Idempotent: a user that already exists is skipped.
 *
 * Run (by hand, once, by Lane B after Johnny's DB tap), with the variables in the
 * environment of that one command — never pasted into chat, logs or files in the repo:
 *
 *   NEXT_PUBLIC_APP_ENV=demo \
 *   DEMO_PROJECT_REF=<the demo project's ref> \
 *   NEXT_PUBLIC_SUPABASE_URL=https://<the demo project's ref>.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=<demo service-role key> \
 *   npx tsx scripts/DEMO-ONLY-seed-people.ts --yes-demo
 *
 * Refuses (exit 1) unless ALL of these hold:
 *   - the flag --yes-demo is given;
 *   - NEXT_PUBLIC_APP_ENV is exactly 'demo' (so 'live', empty or anything else refuses);
 *   - NEXT_PUBLIC_SUPABASE_URL is https://${DEMO_PROJECT_REF}.supabase.co (DEMO_PROJECT_REF required),
 *     or http://127.0.0.1 / http://localhost (a local throwaway stack);
 *   - LIVE_PROJECT_REF, if set, is not the target.
 * The service-role key is never printed.
 *
 * Uses @supabase/supabase-js directly (lib/supabase/admin.ts is server-only and
 * cannot be imported outside Next).
 */
import { createClient } from "@supabase/supabase-js";

const DEMO_PEOPLE = [
  { id: "0d000000-0000-4000-8000-000000000001", label: "Alex R." },
  { id: "0d000000-0000-4000-8000-000000000002", label: "Sam K." },
  { id: "0d000000-0000-4000-8000-000000000003", label: "Jordan P." },
] as const;

function refuse(reason: string): never {
  console.error(`REFUSED (DEMO-ONLY seed): ${reason}`);
  process.exit(1);
}

function checkTarget(): { url: string; serviceRoleKey: string } {
  if (!process.argv.slice(2).includes("--yes-demo")) {
    refuse("pass --yes-demo to confirm this targets the t3-code-pilot-demo project.");
  }

  const appEnv = process.env.NEXT_PUBLIC_APP_ENV;
  if (appEnv !== "demo") {
    refuse(`NEXT_PUBLIC_APP_ENV must be 'demo' (got ${appEnv ? `'${appEnv}'` : "nothing"}).`);
  }

  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!rawUrl) refuse("NEXT_PUBLIC_SUPABASE_URL is not set.");
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    refuse("NEXT_PUBLIC_SUPABASE_URL is not a valid URL.");
  }

  const isLocal = url.protocol === "http:" && (url.hostname === "127.0.0.1" || url.hostname === "localhost");
  if (!isLocal) {
    const demoRef = process.env.DEMO_PROJECT_REF;
    if (!demoRef || !/^[a-z0-9]+$/.test(demoRef)) {
      refuse("DEMO_PROJECT_REF is required (the demo project's ref, lowercase letters and digits).");
    }
    if (url.protocol !== "https:" || url.hostname !== `${demoRef}.supabase.co`) {
      refuse("NEXT_PUBLIC_SUPABASE_URL is not the demo project (expected https://${DEMO_PROJECT_REF}.supabase.co).");
    }
    const liveRef = process.env.LIVE_PROJECT_REF;
    if (liveRef && liveRef === demoRef) refuse("DEMO_PROJECT_REF equals LIVE_PROJECT_REF.");
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) refuse("SUPABASE_SERVICE_ROLE_KEY is not set.");

  return { url: url.origin, serviceRoleKey };
}

async function main() {
  const { url, serviceRoleKey } = checkTarget();
  console.log(`DEMO-ONLY seed: creating demo auth users on ${url}`);

  const admin = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  for (const person of DEMO_PEOPLE) {
    const email = `${person.id}@people.invalid`;
    const existing = await admin.auth.admin.getUserById(person.id);
    if (existing.data?.user) {
      if (existing.data.user.email?.toLowerCase() !== email) {
        refuse(`auth user ${person.id} exists with an unexpected email; not touching it.`);
      }
      console.log(`  skip   ${person.label} (${person.id}) — already exists`);
      continue;
    }
    if (existing.error && existing.error.status !== 404) {
      refuse(`could not look up ${person.id} (status ${existing.error.status ?? "?"}).`);
    }

    const created = await admin.auth.admin.createUser({ id: person.id, email, email_confirm: true });
    if (created.error || created.data.user?.id !== person.id) {
      refuse(`could not create ${person.label} (${person.id}) (status ${created.error?.status ?? "?"}).`);
    }
    console.log(`  create ${person.label} (${person.id})`);
  }

  console.log("Done. Next: run supabase/seed/DEMO-ONLY-seed.sql against the demo DB (see its header).");
}

main().catch(() => refuse("unexpected error (details withheld so no secret can leak)."));

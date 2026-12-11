import { describe, expect, it } from "vitest";
import { helpText, normalizeBaseUrl, parseArgs } from "./args";
import { envFromHtml, liveRefusalMessage } from "./banner";
import { formatBundleHits, scanSource, scriptUrlsFromHtml } from "./bundles";
import { isUpperVfCode, lowercaseCode, makeVfCode } from "./codes";
import { missingEnv, readRuntimeEnv } from "./env";
import { historyMarkers, isNewestFirst, parseStamp, stampToTime } from "./history";
import {
  DAYS_LATE,
  emptyMyToolsOk,
  fitsWidth,
  onlyPersonRows,
  rowIsDaysLate,
  rowMatchesQuery,
  sameCodeSet,
  sidebarBadgeCount,
  unexpectedCodes,
} from "./match";
import { payloadProblems } from "./payload";
import { holderNameIn, roundIsOneWinner } from "./race";
import { formatCheck, redact } from "./report";
import { anonRpcBody, errorText, isAccessError, isAnonExecuteDenied, isEmptyArray, isNotYours, rowsBelongTo } from "./rest";
import { accessTokenFromCookies, authCookieKey, encodeSessionCookie, jwtSub } from "./session";

const SECRET = "service-role-test-value";

describe("args", () => {
  it("parses help and base-url", () => {
    expect(parseArgs(["--help"]).help).toBe(true);
    expect(parseArgs(["--base-url", "https://preview.example"]).baseUrl).toBe("https://preview.example");
    expect(parseArgs(["--base-url=https://preview.example"]).baseUrl).toBe("https://preview.example");
  });

  it("rejects a missing or non-http base URL", () => {
    expect(() => parseArgs(["--base-url"])).toThrow(/needs a URL/);
    expect(() => normalizeBaseUrl("not a url")).toThrow(/not a URL/);
    expect(() => normalizeBaseUrl("javascript:alert(1)")).toThrow(/http/);
  });

  it("strips the trailing slash and query", () => {
    expect(normalizeBaseUrl("https://preview.example/path/?q=1")).toBe("https://preview.example/path");
  });

  it("lists env names and no secret values", () => {
    const text = helpText();
    expect(text).toContain("NEXT_PUBLIC_SUPABASE_URL");
    expect(text).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    expect(text).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(text).not.toContain(SECRET);
  });
});

describe("env", () => {
  it("names every missing variable and returns trimmed values", () => {
    expect(missingEnv({})).toEqual([
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
    ]);
    const runtime = readRuntimeEnv({
      NEXT_PUBLIC_SUPABASE_URL: " https://example.supabase.co/ ",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: " anon-key-value ",
      SUPABASE_SERVICE_ROLE_KEY: ` ${SECRET} `,
    });
    expect(runtime.supabaseUrl).toBe("https://example.supabase.co");
    expect(runtime.serviceRoleKey).toBe(SECRET);
  });
});

describe("banner", () => {
  it("reads data-env from the banner tag in either attribute order", () => {
    expect(envFromHtml('<div data-slot="env-banner" data-env="demo"></div>')).toBe("demo");
    expect(envFromHtml("<div data-env='live' data-slot='env-banner'></div>")).toBe("live");
    expect(envFromHtml("<div data-env='demo'></div>")).toBeNull();
  });

  it("refuses live without echoing a key", () => {
    expect(liveRefusalMessage()).toContain("NEXT_PUBLIC_APP_ENV=live");
    expect(liveRefusalMessage()).not.toContain(SECRET);
  });
});

describe("codes", () => {
  it("builds VF- and four digits", () => {
    expect(makeVfCode(7)).toBe("VF-0007");
    expect(makeVfCode(9999)).toBe("VF-9999");
    expect(lowercaseCode("VF-0007")).toBe("vf-0007");
    expect(isUpperVfCode("VF-0007")).toBe(true);
    expect(isUpperVfCode("vf-0007")).toBe(false);
    expect(() => makeVfCode(10000)).toThrow(/0 to 9999/);
  });
});

describe("session", () => {
  it("reads a base64 session cookie and a chunked one", () => {
    const token = jwtWithSub("person-1");
    const url = "https://abcd.supabase.co";
    const key = authCookieKey(url);
    expect(key).toBe("sb-abcd-auth-token");
    const encoded = encodeSessionCookie({ access_token: token });
    expect(accessTokenFromCookies([{ name: key, value: encoded }], url)).toBe(token);
    const chunks = [
      { name: `${key}.1`, value: encoded.slice(3) },
      { name: `${key}.0`, value: encoded.slice(0, 3) },
    ];
    expect(accessTokenFromCookies(chunks, url)).toBe(token);
    expect(jwtSub(token)).toBe("person-1");
  });
});

describe("rest classifiers", () => {
  it("treats permission failures as errors and a 2xx body as success", () => {
    expect(isAccessError(401, { message: "permission denied", code: "42501" }, "")).toBe(true);
    expect(isAccessError(400, { message: "FORBIDDEN" }, "")).toBe(true);
    expect(isAccessError(201, { id: "row" }, "")).toBe(false);
    expect(isNotYours(400, { message: "NOT_YOURS", code: "P0001" }, "")).toBe(true);
    expect(isNotYours(200, { id: "row" }, "NOT_YOURS")).toBe(false);
  });

  it("does not call a function-body error an anon denial", () => {
    expect(isAnonExecuteDenied(401, { message: "permission denied for function crew_tools" }, "")).toBe(true);
    expect(isAnonExecuteDenied(404, {}, "")).toBe(true);
    expect(isAnonExecuteDenied(400, { message: "NOT_SIGNED_IN", code: "P0001" }, "")).toBe(false);
    expect(isAnonExecuteDenied(200, false, "")).toBe(false);
    expect(isEmptyArray([])).toBe(true);
    expect(rowsBelongTo([{ person_id: "a" }], "person_id", "a")).toBe(true);
    expect(rowsBelongTo([], "id", "a")).toBe(false);
    expect(errorText({ message: "nope", code: "42501" }, "")).toContain("42501");
    expect(anonRpcBody("create_first_manager").p_display_name).toBe("Verify Probe");
  });
});

describe("payload and bundles", () => {
  it("flags other names and admin controls", () => {
    expect(payloadProblems("This page is for managers", ["Sam K."])).toEqual([]);
    expect(payloadProblems("Sam K. has CD-07. Add tool", ["Sam K."])).toEqual([
      "other person Sam K.",
      'admin content "Add tool"',
    ]);
  });

  it("reports bundle hits without the key value", () => {
    const hits = scanSource(`const name = "SUPABASE_SERVICE_ROLE_KEY"; const value = "${SECRET}";`, SECRET);
    expect(hits).toEqual({ name: true, value: true });
    const text = formatBundleHits(hits);
    expect(text).toContain("service-role key name");
    expect(text).toContain("service-role key value");
    expect(text).not.toContain(SECRET);
    expect(scanSource("plain", "").value).toBe(false);
    expect(formatBundleHits({ name: false, value: false })).toBeNull();
  });

  it("collects next static script URLs", () => {
    const html = '<script src="/_next/static/chunks/app.js"></script><script src="/other.js"></script>';
    expect(scriptUrlsFromHtml(html, "https://preview.example/sign-in")).toEqual([
      "https://preview.example/_next/static/chunks/app.js",
    ]);
  });
});

describe("find, race, history, report", () => {
  it("matches imp the way Find does", () => {
    expect(rowMatchesQuery({ code: "ID-08", name: "Impact driver" }, "imp")).toBe(true);
    expect(rowMatchesQuery({ code: "IW-12", name: "Impact wrench" }, "imp")).toBe(true);
    expect(rowMatchesQuery({ code: "AG-02", name: "Angle grinder" }, "imp")).toBe(false);
    expect(rowMatchesQuery({ code: "IW-12", name: "Impact wrench" }, "iw12")).toBe(true);
    expect(unexpectedCodes(["CD-07", "HD-05"], ["CD-07"])).toEqual(["HD-05"]);
  });

  it("judges a race round and the empty my-tools copy", () => {
    expect(roundIsOneWinner("success", "lost")).toBe(true);
    expect(roundIsOneWinner("success", "success")).toBe(false);
    expect(holderNameIn("Someone just checked this out. VF-1234 went out.", ["Alex R.", "Sam K."])).toBeNull();
    expect(holderNameIn("Out with Sam K.", ["Alex R.", "Sam K."])).toBe("Sam K.");
    expect(emptyMyToolsOk(2, null)).toEqual({ observed: false, ok: true });
    expect(emptyMyToolsOk(0, "Nothing checked out")).toEqual({ observed: true, ok: true });
    expect(emptyMyToolsOk(0, "blank")).toEqual({ observed: true, ok: false });
    expect(fitsWidth(390, 390)).toBe(true);
    expect(fitsWidth(391, 390)).toBe(false);
  });

  it("checks who-has-what sets, the sam filter, and days late", () => {
    expect(sameCodeSet(["CD-07", "VF-1000"], ["VF-1000", "CD-07"])).toBe(true);
    expect(onlyPersonRows(["HD-05 Sam K."], "Sam K.", ["Alex R.", "Jordan P."])).toBe(true);
    expect(onlyPersonRows(["HD-05 Sam K. and Alex R."], "Sam K.", ["Alex R."])).toBe(false);
    expect(sidebarBadgeCount("Overdue\n2\nitems")).toBe(2);
    expect(rowIsDaysLate("3 days late")).toBe(true);
    expect(rowIsDaysLate("Due tomorrow")).toBe(false);
    expect(DAYS_LATE.test("1 day late")).toBe(true);
  });

  it("orders history newest first", () => {
    const newer = "Wed Dec 10 · 4:40 PM";
    const older = "Tue Dec 9 · 9:05 AM";
    expect(parseStamp(newer)?.hour).toBe(16);
    const now = new Date("2026-12-11T12:00:00Z");
    const times = [stampToTime(newer, now), stampToTime(older, now)];
    expect(times[0]).not.toBeNull();
    expect(isNewestFirst(times as number[])).toBe(true);
    expect(isNewestFirst([1, 2])).toBe(false);
    expect(historyMarkers("Out now\nAdded to tools")).toEqual({ outNow: true, added: true });
  });

  it("redacts secrets from PASS/FAIL lines", () => {
    expect(formatCheck(1, "sign-in", true)).toBe("PASS 01 sign-in");
    expect(formatCheck(12, "access", false, `saw ${SECRET}`)).toContain("FAIL 12 access");
    expect(redact(`leak ${SECRET} end`, [SECRET])).toBe("leak [redacted] end");
    expect(redact(`leak ${SECRET} end`, [SECRET])).not.toContain(SECRET);
  });
});

function jwtWithSub(sub: string): string {
  const payload = Buffer.from(JSON.stringify({ sub })).toString("base64url");
  return `eyJhbGciOiJub25lIn0.${payload}.sig`;
}

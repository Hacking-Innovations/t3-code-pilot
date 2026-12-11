export interface BundleHits {
  name: boolean;
  value: boolean;
}

const KEY_NAME = "SUPABASE_SERVICE_ROLE_KEY";

/** Pass/fail only. The returned object never carries the key value. */
export function scanSource(source: string, keyValue: string): BundleHits {
  return {
    name: source.includes(KEY_NAME),
    value: keyValue.length > 0 && source.includes(keyValue),
  };
}

export function mergeHits(a: BundleHits, b: BundleHits): BundleHits {
  return { name: a.name || b.name, value: a.value || b.value };
}

/** Failure text that names what was found and never the key value. */
export function formatBundleHits(hits: BundleHits): string | null {
  if (!hits.name && !hits.value) return null;
  const parts: string[] = [];
  if (hits.name) parts.push("the service-role key name");
  if (hits.value) parts.push("the service-role key value");
  return `client bundle contains ${parts.join(" and ")}`;
}

export function scriptUrlsFromHtml(html: string, pageUrl: string): string[] {
  const found = new Set<string>();
  const re = /<(?:script|link)\b[^>]*(?:src|href)=["']([^"']+\.js(?:\?[^"']*)?)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const absolute = toAbsolute(match[1], pageUrl);
    if (absolute && isClientBundle(absolute)) found.add(absolute.split("?")[0]);
  }
  return [...found];
}

export function chunkRefs(source: string, pageUrl: string): string[] {
  const found = new Set<string>();
  const re = /\/_next\/static\/[^"'\\\s)]+\.js/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source))) {
    const absolute = toAbsolute(match[0], pageUrl);
    if (absolute && isClientBundle(absolute)) found.add(absolute);
  }
  return [...found];
}

function toAbsolute(href: string, pageUrl: string): string | null {
  try {
    return new URL(href, pageUrl).toString();
  } catch {
    return null;
  }
}

function isClientBundle(url: string): boolean {
  return url.includes("/_next/static/") && !url.endsWith(".map");
}

/**
 * Download client bundles linked from the given HTML and from chunks they reference.
 * Returns pass/fail bits only — the key value is not copied into the result.
 */
export async function scanBundleTree(baseUrl: string, htmlDocuments: readonly string[], keyValue: string): Promise<BundleHits> {
  const queue: string[] = [];
  const seen = new Set<string>();
  const add = (url: string) => {
    if (seen.has(url) || seen.size >= 400) return;
    seen.add(url);
    queue.push(url);
  };
  for (const html of htmlDocuments) {
    for (const url of scriptUrlsFromHtml(html, `${baseUrl}/`)) add(url);
  }
  let hits: BundleHits = { name: false, value: false };
  while (queue.length > 0) {
    const url = queue.shift();
    if (!url) break;
    const response = await fetch(url);
    if (!response.ok) continue;
    const source = await response.text();
    hits = mergeHits(hits, scanSource(source, keyValue));
    for (const next of chunkRefs(source, url)) add(next);
    if (hits.name && hits.value) break;
  }
  if (seen.size === 0) {
    throw new Error("No client JS bundles were found to scan");
  }
  return hits;
}

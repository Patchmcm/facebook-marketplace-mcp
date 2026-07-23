const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

export interface KbbLookupParams {
  year: number;
  make: string;
  model: string;
  trim?: string;
  mileage?: number;
  zip?: string;
  condition?: string;
}

export interface KbbLookupResult {
  privatePartyValue: number;
  sourceUrl: string;
}

function slugify(input: string): string {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/**
 * Best-effort scrape of KBB's private-party pricing page. KBB renders pricing
 * client-side, so this relies on the JSON payload KBB embeds in the initial
 * HTML response (__NEXT_DATA__ or similar) — same fragility pattern as the
 * Facebook GraphQL replay: breaks whenever KBB changes their page structure.
 */
export async function lookupKbbPrivatePartyValue(
  params: KbbLookupParams
): Promise<KbbLookupResult> {
  const makeSlug = slugify(params.make);
  const modelSlug = slugify(params.model);
  const url = `https://www.kbb.com/${makeSlug}/${modelSlug}/${params.year}/${
    params.trim ? slugify(params.trim) + "/" : ""
  }`;

  const res = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      "Accept-Language": "en-US,en;q=0.9",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (!res.ok) {
    throw new Error(`KBB request failed: ${res.status} ${res.statusText}`);
  }

  const html = await res.text();

  const nextDataMatch = html.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
  );

  let privatePartyValue: number | undefined;

  if (nextDataMatch) {
    try {
      const json = JSON.parse(nextDataMatch[1]);
      privatePartyValue = findPrivatePartyValue(json);
    } catch {
      // fall through to regex fallback
    }
  }

  if (privatePartyValue === undefined) {
    // Fallback: look for a dollar figure near "Private Party" text
    const regexMatch = html.match(
      /Private Party[^$]{0,200}\$([\d,]+)/i
    );
    if (regexMatch) {
      privatePartyValue = Number(regexMatch[1].replace(/,/g, ""));
    }
  }

  if (privatePartyValue === undefined) {
    throw new Error(
      `Could not extract private party value from KBB page (${url}). KBB may have changed their page structure, or blocked the request — manual lookup required.`
    );
  }

  return { privatePartyValue, sourceUrl: url };
}

function findPrivatePartyValue(node: unknown, depth = 0): number | undefined {
  if (depth > 8 || node === null || typeof node !== "object") return undefined;

  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (
      /privateparty/i.test(key) &&
      (typeof value === "number" || typeof value === "string")
    ) {
      const n = Number(value);
      if (!Number.isNaN(n) && n > 0) return n;
    }
    if (typeof value === "object" && value !== null) {
      const found = findPrivatePartyValue(value, depth + 1);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

import { fetchText } from "./http";
import { atsScrapers } from "./registry";
import type { AtsType } from "./types";

type Ats = Exclude<AtsType, "custom">;

export interface Detection {
  ats: Ats;
  slug: string;
  jobCount: number;
  /** One job URL so you can eyeball that it is the right company. */
  sampleUrl?: string;
  how: "url" | "page" | "guess";
}

/** Patterns that reveal which ATS a careers page uses (in its URL, links, iframes or scripts). */
const PATTERNS: [Ats, RegExp][] = [
  ["greenhouse", /boards-api\.greenhouse\.io\/v1\/boards\/([\w-]+)/gi],
  ["greenhouse", /(?:job-boards|boards)(?:\.eu)?\.greenhouse\.io\/(?:embed\/job_board(?:\/js)?\?for=)?([\w-]+)/gi],
  ["lever", /jobs(?:\.eu)?\.lever\.co\/([\w.-]+)/gi],
  ["ashby", /jobs\.ashbyhq\.com\/([\w.%-]+)/gi],
  ["ashby", /api\.ashbyhq\.com\/posting-api\/job-board\/([\w.%-]+)/gi],
  ["workable", /apply\.workable\.com\/(?:api\/v\d\/(?:widget\/)?accounts\/)?([\w-]+)/gi],
  ["smartrecruiters", /(?:jobs|careers)\.smartrecruiters\.com\/([\w-]+)/gi],
  ["recruitee", /([\w-]+)\.recruitee\.com/gi],
];

const IGNORED_SLUGS = new Set(["embed", "api", "j", "v1", "jobs", "careers", "static", "assets", "www", "widget"]);

function findInText(text: string): { ats: Ats; slug: string }[] {
  const found = new Map<string, { ats: Ats; slug: string }>();
  for (const [ats, re] of PATTERNS) {
    for (const m of text.matchAll(re)) {
      const slug = decodeURIComponent(m[1]).replace(/[.]+$/, "");
      if (!slug || IGNORED_SLUGS.has(slug.toLowerCase())) continue;
      found.set(`${ats}:${slug.toLowerCase()}`, { ats, slug });
    }
  }
  return [...found.values()];
}

/** "https://www.thinking-machines.ai/careers" -> ["thinking-machines", "thinkingmachines"] */
function guessSlugs(url: string): string[] {
  const host = new URL(url).hostname.replace(/^(www|careers|jobs)\./, "");
  const name = host.split(".")[0];
  return [...new Set([name, name.replace(/-/g, ""), name.replace(/-/g, "_")])];
}

async function verify(ats: Ats, slug: string): Promise<{ n: number; sampleUrl?: string } | null> {
  try {
    const jobs = await atsScrapers[ats]({ id: "detect", name: "detect", careersUrl: "", ats, slug });
    return { n: jobs.length, sampleUrl: jobs[0]?.url };
  } catch {
    return null;
  }
}

/** Figure out which ATS (and board slug) a careers page uses. Verifies each guess against the real API. */
export async function detect(careersUrl: string): Promise<Detection[]> {
  const out: Detection[] = [];
  const tryAll = async (cands: { ats: Ats; slug: string }[], how: Detection["how"]) => {
    for (const c of cands) {
      if (out.some((o) => o.ats === c.ats && o.slug.toLowerCase() === c.slug.toLowerCase())) continue;
      const v = await verify(c.ats, c.slug);
      // Some ATSs return 200 + empty list for unknown slugs, so only trust empty boards found in the URL/page.
      if (v && (v.n > 0 || how !== "guess")) out.push({ ...c, jobCount: v.n, sampleUrl: v.sampleUrl, how });
    }
  };

  await tryAll(findInText(careersUrl), "url");
  if (!out.length) {
    try {
      await tryAll(findInText(await fetchText(careersUrl)), "page");
    } catch {
      /* page blocked or down — fall through to guessing */
    }
  }
  if (!out.length) {
    const slugs = guessSlugs(careersUrl);
    await tryAll(
      slugs.flatMap((slug) => (Object.keys(atsScrapers) as Ats[]).map((ats) => ({ ats, slug }))),
      "guess",
    );
  }
  return out;
}

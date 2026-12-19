/**
 * jobboards.ts — standalone job-board scraper, extracted from RoleLog.
 *
 * Zero dependencies. Needs a runtime with global `fetch` (Node 18+, Bun, Deno, edge runtimes).
 * Reads public JSON APIs of 6 applicant tracking systems (ATS); no logins, no HTML scraping.
 *
 *   import companies from "./companies.json";
 *   import { scrapeMany, recentJobs } from "./jobboards";
 *   const results = await scrapeMany(companies.companies);
 *   const fresh = results.flatMap((r) => recentJobs(r.jobs, 3));
 *
 * See scraper-guide.md for how it works and how to extend it.
 */

// ---------------------------------------------------------------- types

export type Ats = "greenhouse" | "lever" | "ashby" | "workable" | "smartrecruiters" | "recruitee";

/** One company to scrape. `slug` is the company's board name on its ATS. */
export interface Company {
  id: string;
  name: string;
  ats: Ats;
  slug: string;
  careersUrl?: string;
}

/** A normalized job, whatever ATS it came from. (companyId, jobId) is unique. */
export interface Job {
  companyId: string;
  companyName: string;
  jobId: string;
  title: string;
  url: string;
  /** ISO 8601, or null when the board doesn't publish a date. */
  postedAt: string | null;
  /** e.g. "$140K – $165K", only when the board publishes a yearly range. */
  salary: string | null;
}

export interface CompanyResult {
  company: Company;
  jobs: Job[];
  /** Set when the board couldn't be read (404 = wrong slug, 5xx/timeout = try later). */
  error?: string;
  ms: number;
}

// ---------------------------------------------------------------- http helpers

const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

async function fetchJson<T>(url: string, timeoutMs = 20_000): Promise<T> {
  const res = await fetch(url, {
    headers: { "user-agent": USER_AGENT, accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return (await res.json()) as T;
}

/** "2026-12-08 09:00:31 UTC", ISO strings and epoch milliseconds -> ISO, or null. */
export function toIso(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  const d =
    typeof value === "number"
      ? new Date(value)
      : new Date(String(value).replace(" UTC", "Z").replace(/^(\d{4}-\d{2}-\d{2}) /, "$1T"));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const shortMoney = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n));
const SYMBOL: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", CAD: "CA$", AUD: "A$", INR: "₹" };

/** (140000, 165000, "USD") -> "$140K – $165K" */
export function formatRange(min?: number | null, max?: number | null, currency = "USD"): string | null {
  if (!min && !max) return null;
  const sym = SYMBOL[currency?.toUpperCase()] ?? `${currency} `;
  if (min && max && min !== max) return `${sym}${shortMoney(min)} – ${sym}${shortMoney(max)}`;
  return `${sym}${shortMoney((min || max)!)}`;
}

// ---------------------------------------------------------------- one adapter per ATS

type Adapter = (c: Company) => Promise<Job[]>;
const base = (c: Company) => ({ companyId: c.id, companyName: c.name });
const slug = (c: Company) => encodeURIComponent(c.slug);

/** Greenhouse — https://developers.greenhouse.io/job-board.html */
const greenhouse: Adapter = async (c) => {
  type J = { id: number; title: string; absolute_url: string; first_published?: string | null };
  const d = await fetchJson<{ jobs: J[] }>(`https://boards-api.greenhouse.io/v1/boards/${slug(c)}/jobs`);
  // first_published = when it went live. updated_at changes on every edit — don't use it as "posted".
  return d.jobs.map((j) => ({ ...base(c), jobId: String(j.id), title: j.title.trim(), url: j.absolute_url, postedAt: toIso(j.first_published), salary: null }));
};

/** Lever — https://github.com/lever/postings-api */
const lever: Adapter = async (c) => {
  type J = { id: string; text: string; hostedUrl: string; createdAt?: number; salaryRange?: { min?: number; max?: number; currency?: string; interval?: string } };
  const jobs = await fetchJson<J[]>(`https://api.lever.co/v0/postings/${slug(c)}?mode=json`);
  return jobs.map((j) => ({
    ...base(c),
    jobId: j.id,
    title: j.text.trim(),
    url: j.hostedUrl,
    postedAt: toIso(j.createdAt),
    salary: j.salaryRange && (!j.salaryRange.interval || /year|annual/i.test(j.salaryRange.interval)) ? formatRange(j.salaryRange.min, j.salaryRange.max, j.salaryRange.currency) : null,
  }));
};

/** Ashby — https://developers.ashbyhq.com/docs/public-job-posting-api */
const ashby: Adapter = async (c) => {
  type J = { id: string; title: string; jobUrl: string; publishedAt?: string; isListed?: boolean; shouldDisplayCompensationOnJobPostings?: boolean; compensation?: { compensationTierSummary?: string | null } };
  const d = await fetchJson<{ jobs: J[] }>(`https://api.ashbyhq.com/posting-api/job-board/${slug(c)}?includeCompensation=true`);
  return d.jobs
    .filter((j) => j.isListed !== false) // unlisted = hidden on the real careers page
    .map((j) => {
      // "$250K – $400K • Offers Equity" -> "$250K – $400K"
      const s = j.compensation?.compensationTierSummary?.split("•")[0].trim();
      return { ...base(c), jobId: j.id, title: j.title.trim(), url: j.jobUrl, postedAt: toIso(j.publishedAt), salary: j.shouldDisplayCompensationOnJobPostings !== false && s && /\d/.test(s) ? s : null };
    });
};

/** Workable — public widget API used by Workable's own embeddable board. */
const workable: Adapter = async (c) => {
  type J = { shortcode: string; title: string; url: string; published_on?: string; created_at?: string };
  const d = await fetchJson<{ jobs: J[] }>(`https://apply.workable.com/api/v1/widget/accounts/${slug(c)}`);
  return d.jobs.map((j) => ({ ...base(c), jobId: j.shortcode, title: j.title.trim(), url: j.url, postedAt: toIso(j.published_on ?? j.created_at), salary: null }));
};

/** SmartRecruiters — https://developers.smartrecruiters.com/docs/posting-api (paged, 100 per page). */
const smartrecruiters: Adapter = async (c) => {
  type P = { totalFound: number; content: { id: string; name: string; releasedDate?: string }[] };
  const out: Job[] = [];
  for (let offset = 0; offset < 1000; offset += 100) {
    const p = await fetchJson<P>(`https://api.smartrecruiters.com/v1/companies/${slug(c)}/postings?limit=100&offset=${offset}`);
    for (const j of p.content) out.push({ ...base(c), jobId: j.id, title: j.name.trim(), url: `https://jobs.smartrecruiters.com/${slug(c)}/${j.id}`, postedAt: toIso(j.releasedDate), salary: null });
    if (offset + 100 >= p.totalFound) break;
  }
  return out;
};

/** Recruitee — https://docs.recruitee.com/reference/offers */
const recruitee: Adapter = async (c) => {
  type O = { id: number; title: string; careers_url: string; published_at?: string; created_at?: string; salary?: { min?: string; max?: string; currency?: string; period?: string } | null };
  const d = await fetchJson<{ offers: O[] }>(`https://${slug(c)}.recruitee.com/api/offers/`);
  return d.offers.map((o) => ({
    ...base(c),
    jobId: String(o.id),
    title: o.title.trim(),
    url: o.careers_url,
    postedAt: toIso(o.published_at ?? o.created_at),
    salary: o.salary && /year/i.test(o.salary.period ?? "") ? formatRange(Number(o.salary.min) || null, Number(o.salary.max) || null, o.salary.currency) : null,
  }));
};

export const adapters: Record<Ats, Adapter> = { greenhouse, lever, ashby, workable, smartrecruiters, recruitee };

// ---------------------------------------------------------------- running many companies

/** Scrape one company. Never throws: failures come back as `error`. */
export async function scrapeCompany(company: Company): Promise<CompanyResult> {
  const started = Date.now();
  try {
    const adapter = adapters[company.ats];
    if (!adapter) throw new Error(`Unsupported ATS "${company.ats}"`);
    return { company, jobs: await adapter(company), ms: Date.now() - started };
  } catch (e) {
    return { company, jobs: [], error: e instanceof Error ? e.message : String(e), ms: Date.now() - started };
  }
}

/** Scrape many companies, `concurrency` boards at a time. One failing board doesn't stop the rest. */
export async function scrapeMany(companies: Company[], concurrency = 10): Promise<CompanyResult[]> {
  const results = new Array<CompanyResult>(companies.length);
  let next = 0;
  const worker = async () => {
    while (next < companies.length) {
      const i = next++;
      results[i] = await scrapeCompany(companies[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, companies.length) }, worker));
  return results;
}

/**
 * Check companies in order until `want` of them have at least one job passing `keep`
 * (RoleLog's "load 10 companies that have jobs"). Returns every company checked, so the
 * next call can continue with the companies not in the result.
 */
export async function firstCompaniesWithJobs(companies: Company[], keep: (job: Job) => boolean, want = 10, concurrency = 10): Promise<CompanyResult[]> {
  const out: CompanyResult[] = [];
  let found = 0;
  for (let i = 0; i < companies.length && found < want; i += concurrency) {
    for (const r of await scrapeMany(companies.slice(i, i + concurrency), concurrency)) {
      out.push(r);
      if (r.jobs.some(keep) && ++found === want) break;
    }
  }
  return out;
}

// ---------------------------------------------------------------- filtering

/** Jobs posted in the last `days` days, newest first. Undated jobs are dropped (track first-seen yourself if you need them). */
export function recentJobs(jobs: Job[], days: number, now = new Date()): Job[] {
  const cutoff = now.getTime() - days * 86_400_000;
  return jobs.filter((j) => j.postedAt && Date.parse(j.postedAt) >= cutoff).sort((a, b) => b.postedAt!.localeCompare(a.postedAt!));
}

const NON_TECH =
  /\b(recruit\w*|talent|sourcer|marketing|marketer|sales(?! ?force)|account (executive|manager|director)|business development|partnerships?|partner manager|counsel|legal|attorney|paralegal|accountants?|accounting|payroll|tax|treasury|audit(or)?|compliance|customer (success|support|service|experience)|copywriter|people (partner|operations|ops)|hr|human resources|procurement|facilities|executive assistant|product (specialist|counsel|operations|support)|(manufacturing|assembly|machine|maintenance) (operator|technician))\b/i;
const STRONG_TECH =
  /\b(engineers?|engineering|developers?|programmers?|swe|sre|architects?|solutions? architecture|tech lead|devops|devsecops|data (scientists?|science|analysts?|analytics)|business intelligence|incident responder|designers?|product (manager|owner|lead|designer)|(full|front|back)[ -]?(stack|end)|ingenieur|entwickler|d[ée]veloppeur|desenvolvedor\w*|desarrollador\w*|engenheir\w*)\b/i;
const TECH =
  /\b(software|data|analytics|machine learning|ml|ai|llm|deep learning|research (scientist|fellow)|scientists?|quant\w*|security|cyber\w*|infosec|infrastructure|platform|cloud|network|systems? admin\w*|sysadmin|it|information technology|help ?desk|qa|sdet|test(er|ing)|quality assurance|automation|robotics|firmware|hardware|mechatronics|avionics|embedded|blockchain|smart contracts?|protocol|cryptograph\w*|product|design|ux|ui|user research\w*|technical|technology|tech lead|cto|ciso|scrum|agile|android|ios|mobile|web|java|python|golang|rust|react|salesforce|databases?|dba|penetration|threat|soc analyst)\b/i;
const HIRING = /\b(engineering (recruit\w*|talent|sourcer)|(recruit\w*|talent|sourcer)\b.*\b(engineer\w*|design\w*|product))\b/i;

/** Tech role (engineering, data, AI, IT, security, product, design)? From the title only; ~95% accurate. */
export function isTechRole(title: string): boolean {
  if (HIRING.test(title)) return false;
  if (STRONG_TECH.test(title)) return true;
  if (NON_TECH.test(title)) return false;
  return TECH.test(title);
}

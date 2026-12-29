import pLimit from "p-limit";
import { eq, inArray } from "drizzle-orm";
import { companies as allCompanies, settings } from "@config";
import type { Db } from "@/db/client";
import { seenJobs, usedJobs } from "@/db/schema";
import { matchesCountries } from "@/geo/match";
import { jobKey, selectCandidates, type Candidate } from "./filter";
import { matchesRole, type RoleFilter } from "./role";
import { scraperFor } from "./registry";
import type { CompanyConfig, Job } from "./types";

export interface CompanyResult {
  companyId: string;
  companyName: string;
  careersUrl: string;
  /** All open jobs found on the board. */
  totalOpen: number;
  /** Recent + not yet used. */
  candidates: Candidate[];
  error?: string;
  ms: number;
}

export interface RunResult {
  ranAt: string;
  recentDays: number;
  results: CompanyResult[];
}

export interface RunOptions {
  db: Db;
  recentDays?: number;
  /** Limit to these company ids (default: all active). */
  only?: string[];
  now?: Date;
}

/** Scrape every active company (or only some). Used by the command line. */
export async function runScrape(opts: RunOptions): Promise<RunResult> {
  const now = opts.now ?? new Date();
  const recentDays = opts.recentDays ?? settings.recentDays;
  const list = allCompanies.filter((c) => c.active !== false && (!opts.only?.length || opts.only.includes(c.id)));
  const used = await loadUsed(opts.db, list);
  const limit = pLimit(settings.concurrency);

  const results = await Promise.all(list.map((c) => limit(() => scrapeOne(c, { db: opts.db, now, recentDays, role: "all", used }))));

  // Companies with new jobs first (newest job first), then empty ones, then errors.
  results.sort((a, b) => {
    const rank = (r: CompanyResult) => (r.error ? 2 : r.candidates.length ? 0 : 1);
    return rank(a) - rank(b) || (b.candidates[0]?.effectiveDate ?? "").localeCompare(a.candidates[0]?.effectiveDate ?? "");
  });

  return { ranAt: now.toISOString(), recentDays, results };
}

export interface BatchOptions {
  db: Db;
  /** Companies to check, in this order. */
  companies: CompanyConfig[];
  recentDays?: number;
  role?: RoleFilter;
  /** ISO codes. Empty = all countries. */
  countries?: ReadonlySet<string>;
  /** Stop once this many companies with matching jobs are found. */
  want?: number;
  now?: Date;
  /** Don't start another round after this long (keeps us under Vercel's time limit). */
  budgetMs?: number;
}

/**
 * Check companies in order until `want` of them have new jobs matching the role and countries.
 * Returns every company checked, including ones without jobs or with an error.
 * Boards are fetched in parallel rounds, but results end at the last company needed,
 * so the next batch continues with the first company not in the results.
 */
export async function runBatch(opts: BatchOptions): Promise<CompanyResult[]> {
  const { db, companies, want = settings.companiesPerLoad, role = "all", countries = new Set<string>(), budgetMs = 35_000 } = opts;
  const now = opts.now ?? new Date();
  const recentDays = opts.recentDays ?? settings.recentDays;
  const started = Date.now();
  const used = await loadUsed(db, companies);
  const limit = pLimit(settings.concurrency);
  const results: CompanyResult[] = [];
  let next = 0;
  let found = 0;

  while (next < companies.length && found < want && Date.now() - started < budgetMs) {
    const round = companies.slice(next, next + settings.concurrency);
    const scraped = await Promise.all(round.map((c) => limit(() => scrapeOne(c, { db, now, recentDays, role, countries, used }))));
    for (const r of scraped) {
      results.push(r);
      next++;
      if (r.candidates.some((c) => matchesRole(c.tech, role) && matchesCountries(c.countries, countries)) && ++found === want) break;
    }
  }
  return results;
}

interface ScrapeContext {
  db: Db;
  now: Date;
  recentDays: number;
  role: RoleFilter;
  countries?: ReadonlySet<string>;
  /** jobKeys already used in a post. */
  used: Set<string>;
}

async function scrapeOne(c: CompanyConfig, { db, now, recentDays, role, countries, used }: ScrapeContext): Promise<CompanyResult> {
  const started = Date.now();
  const base = { companyId: c.id, companyName: c.name, careersUrl: c.careersUrl };
  try {
    const jobs = await scraperFor(c)(c);
    const firstSeen = await recordSeen(db, c.id, jobs, now);
    const candidates = selectCandidates(jobs, {
      now,
      recentDays,
      maxJobs: c.maxJobs ?? settings.maxJobsPerCompany,
      role,
      countries,
      include: c.include,
      exclude: [...(c.exclude ?? []), ...settings.globalExclude],
      used,
      firstSeen,
    });
    if (!settings.showSalary) candidates.forEach((j) => (j.salary = null));
    return { ...base, totalOpen: jobs.length, candidates, ms: Date.now() - started };
  } catch (e) {
    return { ...base, totalOpen: 0, candidates: [], error: e instanceof Error ? e.message : String(e), ms: Date.now() - started };
  }
}

/** At most 5 queries at once: more than the connection pool (db/client.ts) stalls behind Supavisor. */
const dbLimit = pLimit(5);

/**
 * Jobs without a posted date use the date we first saw them. Dated jobs don't need this,
 * so most companies never touch the database here.
 * The first time a company has undated jobs is a baseline: those are NOT reported as new
 * (otherwise the first run would flood the caption with old jobs).
 */
async function recordSeen(db: Db, companyId: string, jobs: Job[], now: Date): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const undated = jobs.filter((j) => !j.postedAt);
  if (!undated.length) return out;

  const existing = await dbLimit(() => db.select().from(seenJobs).where(eq(seenJobs.companyId, companyId)));
  const known = new Map(existing.map((r) => [r.jobId, r.firstSeenAt]));
  // Baseline jobs get a very old date, so they stay "not new" on later runs too.
  const firstSeenAt = existing.length ? now.toISOString() : new Date(0).toISOString();

  const fresh = undated.filter((j) => !known.has(j.jobId));
  for (let i = 0; i < fresh.length; i += 500) {
    const rows = fresh.slice(i, i + 500).map((j) => ({ companyId, jobId: j.jobId, firstSeenAt }));
    await dbLimit(() => db.insert(seenJobs).values(rows).onConflictDoNothing());
  }

  for (const j of undated) out.set(jobKey(companyId, j.jobId), known.get(j.jobId) ?? firstSeenAt);
  return out;
}

/** Keys of all jobs of these companies that were already used in a post (one query). */
async function loadUsed(db: Db, companies: CompanyConfig[]): Promise<Set<string>> {
  if (!companies.length) return new Set();
  const rows = await db
    .select({ companyId: usedJobs.companyId, jobId: usedJobs.jobId })
    .from(usedJobs)
    .where(inArray(usedJobs.companyId, companies.map((c) => c.id)));
  return new Set(rows.map((r) => jobKey(r.companyId, r.jobId)));
}

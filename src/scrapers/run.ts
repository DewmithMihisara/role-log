import pLimit from "p-limit";
import { and, eq, inArray } from "drizzle-orm";
import { companies as allCompanies, settings } from "@config";
import type { Db } from "@/db/client";
import { seenJobs, usedJobs } from "@/db/schema";
import { jobKey, selectCandidates, type Candidate } from "./filter";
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

export async function runScrape(opts: RunOptions): Promise<RunResult> {
  const now = opts.now ?? new Date();
  const recentDays = opts.recentDays ?? settings.recentDays;
  const list = allCompanies.filter((c) => c.active !== false && (!opts.only?.length || opts.only.includes(c.id)));
  const limit = pLimit(settings.concurrency);

  const results = await Promise.all(list.map((c) => limit(() => scrapeOne(opts.db, c, now, recentDays))));

  // Companies with new jobs first (newest job first), then empty ones, then errors.
  results.sort((a, b) => {
    const rank = (r: CompanyResult) => (r.error ? 2 : r.candidates.length ? 0 : 1);
    return rank(a) - rank(b) || (b.candidates[0]?.effectiveDate ?? "").localeCompare(a.candidates[0]?.effectiveDate ?? "");
  });

  return { ranAt: now.toISOString(), recentDays, results };
}

async function scrapeOne(db: Db, c: CompanyConfig, now: Date, recentDays: number): Promise<CompanyResult> {
  const started = Date.now();
  const base = { companyId: c.id, companyName: c.name, careersUrl: c.careersUrl };
  try {
    const jobs = await scraperFor(c)(c);
    const firstSeen = await recordSeen(db, c.id, jobs, now);
    const used = await loadUsed(db, c.id, jobs);
    const candidates = selectCandidates(jobs, {
      now,
      recentDays,
      maxJobs: c.maxJobs ?? settings.maxJobsPerCompany,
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

/**
 * Store first-seen dates and return them for jobs without a posted date.
 * The very first scrape of a company is a baseline: undated jobs found then are NOT
 * reported as new (otherwise the first run would flood the caption with old jobs).
 */
async function recordSeen(db: Db, companyId: string, jobs: Job[], now: Date): Promise<Map<string, string>> {
  const existing = await db.select().from(seenJobs).where(eq(seenJobs.companyId, companyId));
  const known = new Map(existing.map((r) => [r.jobId, r.firstSeenAt]));
  const isBaseline = existing.length === 0;
  const nowIso = now.toISOString();

  const fresh = jobs.filter((j) => !known.has(j.jobId));
  for (let i = 0; i < fresh.length; i += 500) {
    await db
      .insert(seenJobs)
      .values(fresh.slice(i, i + 500).map((j) => ({ companyId, jobId: j.jobId, firstSeenAt: nowIso })))
      .onConflictDoNothing();
  }

  const out = new Map<string, string>();
  for (const j of jobs) {
    const first = known.get(j.jobId) ?? (isBaseline ? null : nowIso);
    if (first) out.set(jobKey(companyId, j.jobId), first);
  }
  return out;
}

async function loadUsed(db: Db, companyId: string, jobs: Job[]): Promise<Set<string>> {
  if (!jobs.length) return new Set();
  const ids = jobs.map((j) => j.jobId);
  const rows: { jobId: string }[] = [];
  // Chunk large boards to keep queries small.
  for (let i = 0; i < ids.length; i += 500) {
    rows.push(
      ...(await db
        .select({ jobId: usedJobs.jobId })
        .from(usedJobs)
        .where(and(eq(usedJobs.companyId, companyId), inArray(usedJobs.jobId, ids.slice(i, i + 500))))),
    );
  }
  return new Set(rows.map((r) => jobKey(companyId, r.jobId)));
}

import { matchesCountries, type JobCountries } from "@/geo/match";
import { jobCountries } from "@/geo/resolve";
import { isTechRole, matchesRole, type RoleFilter } from "./role";
import type { Job } from "./types";

export interface Candidate extends Job {
  /** Date used for "recent" check: postedAt, or first time we saw it. */
  effectiveDate: string;
  dateSource: "posted" | "first_seen";
  /** Tech role (engineering, data, product, design...), decided from the title. */
  tech: boolean;
  /** Countries the job is open to, decided from its locations. */
  countries: JobCountries;
  /** Pre-ticked in the UI. */
  selected: boolean;
}

export const jobKey = (companyId: string, jobId: string) => `${companyId}::${jobId}`;

export function titleAllowed(title: string, include: string[] = [], exclude: string[] = []): boolean {
  const t = title.toLowerCase();
  if (include.length && !include.some((k) => t.includes(k.toLowerCase()))) return false;
  if (exclude.some((k) => t.includes(k.toLowerCase()))) return false;
  return true;
}

export interface SelectOptions {
  now: Date;
  recentDays: number;
  maxJobs: number;
  /** Only pre-select jobs with this role. Other jobs are still returned. Default "all". */
  role?: RoleFilter;
  /** Only pre-select jobs open to one of these countries. Other jobs are still returned. Empty = all. */
  countries?: ReadonlySet<string>;
  include?: string[];
  exclude?: string[];
  /** Keys (jobKey) already used in a post. */
  used: Set<string>;
  /**
   * For jobs without postedAt: when we first saw them. If a job has no postedAt and no
   * first-seen date it is treated as "old" (e.g. the very first scrape of a custom site).
   */
  firstSeen: Map<string, string>;
}

/** From all open jobs of ONE company, pick the recent, unused ones. Newest first. */
export function selectCandidates(jobs: Job[], o: SelectOptions): Candidate[] {
  const cutoff = o.now.getTime() - o.recentDays * 86_400_000;
  const seen = new Set<string>();
  const out: Candidate[] = [];

  for (const j of jobs) {
    const key = jobKey(j.companyId, j.jobId);
    if (seen.has(key) || o.used.has(key)) continue;
    seen.add(key);
    if (!titleAllowed(j.title, o.include, o.exclude)) continue;

    const effectiveDate = j.postedAt ?? o.firstSeen.get(key) ?? null;
    if (!effectiveDate || new Date(effectiveDate).getTime() < cutoff) continue;

    out.push({ ...j, effectiveDate, dateSource: j.postedAt ? "posted" : "first_seen", tech: isTechRole(j.title), countries: jobCountries(j), selected: false });
  }

  out.sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate));
  out
    .filter((c) => matchesRole(c.tech, o.role ?? "all") && matchesCountries(c.countries, o.countries ?? new Set()))
    .slice(0, o.maxJobs)
    .forEach((c) => (c.selected = true));
  return out;
}

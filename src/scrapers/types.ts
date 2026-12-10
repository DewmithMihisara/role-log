export type AtsType =
  | "greenhouse"
  | "lever"
  | "ashby"
  | "workable"
  | "smartrecruiters"
  | "recruitee"
  | "custom";

/** One company you want to track. Lives in companies.config.ts. */
export interface CompanyConfig {
  /** Stable id used in the DB key. Lowercase, no spaces. e.g. "thinking-machines" */
  id: string;
  /** Name exactly as it should appear in the LinkedIn caption. */
  name: string;
  /** Public careers page (for your reference / detect tool). */
  careersUrl: string;
  ats: AtsType;
  /** Board slug on the ATS (e.g. "e2b" for jobs.ashbyhq.com/e2b). Not used for custom. */
  slug?: string;
  /** For ats: "custom" — key of the scraper in src/scrapers/custom/index.ts */
  custom?: string;
  /** Only keep jobs whose title contains at least one of these (case-insensitive). */
  include?: string[];
  /** Drop jobs whose title contains any of these (case-insensitive). */
  exclude?: string[];
  /** How many jobs of this company are pre-selected for the caption. Overrides the global default. */
  maxJobs?: number;
  /** Set false to temporarily skip this company. Default true. */
  active?: boolean;
}

/** A normalized job, regardless of where it came from. */
export interface Job {
  companyId: string;
  companyName: string;
  /** The job's id on the ATS / site. Together with companyId this is the unique key. */
  jobId: string;
  title: string;
  url: string;
  /** ISO date string, or null when the source doesn't expose one. */
  postedAt: string | null;
  /** Human readable salary range like "$140K – $165K", when available. */
  salary?: string | null;
}

export type Scraper = (company: CompanyConfig) => Promise<Job[]>;

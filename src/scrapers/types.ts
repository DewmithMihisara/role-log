export type AtsType =
  | "greenhouse"
  | "lever"
  | "ashby"
  | "workable"
  | "smartrecruiters"
  | "recruitee"
  | "custom";

/** Industries of the Post generator. Labels are in src/industries.ts. */
export type Industry = "fintech" | "edtech" | "healthtech" | "ai" | "climate";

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

  // Post generator
  /** Puts a company from companies.config.ts in this industry. Not needed in the per-industry files. */
  industry?: Industry;
  /** Company website, used to find its icon. e.g. "stripe.com" */
  domain?: string;
  /** Short line on the tile saying what the company does. e.g. "Payments" */
  tag?: string;
  /** Tile color like "#635bff". Default: the main color of the icon. */
  color?: string;
}

/** One place of a job, as the job board gives it. */
export interface JobLocation {
  /** e.g. "Remote - US" or "London, UK". */
  text?: string;
  /** Country code or name, when the board has a separate field for it. */
  country?: string;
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
  /** Where the job can be done. Turned into countries by src/geo/resolve.ts. */
  locations?: JobLocation[];
  /** The board marks the job as remote. */
  remote?: boolean;
  /** Fewest years of experience asked for. Null when the job doesn't say. */
  minYears?: number | null;
}

export interface ScrapeOptions {
  /** Also read job descriptions (for `minYears`). Some boards then send much more data. */
  details?: boolean;
}

export type Scraper = (company: CompanyConfig, options?: ScrapeOptions) => Promise<Job[]>;

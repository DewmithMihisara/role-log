import { fetchJson, toIso } from "../http";
import { requiredYears } from "../experience";
import type { Scraper } from "../types";

interface AshbyAddress {
  postalAddress?: { addressCountry?: string | null } | null;
}

interface AshbyJob {
  id: string;
  title: string;
  jobUrl: string;
  publishedAt?: string;
  descriptionPlain?: string;
  isListed?: boolean;
  location?: string | null;
  secondaryLocations?: { location?: string | null; address?: AshbyAddress | null }[] | null;
  address?: AshbyAddress | null;
  isRemote?: boolean | null;
  shouldDisplayCompensationOnJobPostings?: boolean;
  compensation?: { compensationTierSummary?: string | null };
}

/** https://developers.ashbyhq.com/docs/public-job-posting-api — public, no auth. */
export const ashby: Scraper = async (c) => {
  const data = await fetchJson<{ jobs: AshbyJob[] }>(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(c.slug!)}?includeCompensation=true`,
  );
  return data.jobs
    .filter((j) => j.isListed !== false)
    .map((j) => ({
      companyId: c.id,
      companyName: c.name,
      jobId: j.id,
      title: j.title.trim(),
      url: j.jobUrl,
      postedAt: toIso(j.publishedAt),
      salary: j.shouldDisplayCompensationOnJobPostings !== false ? ashbySalary(j.compensation?.compensationTierSummary) : null,
      locations: [j, ...(j.secondaryLocations ?? [])].map((l) => ({
        text: l.location ?? undefined,
        country: l.address?.postalAddress?.addressCountry ?? undefined,
      })),
      remote: j.isRemote === true,
      minYears: requiredYears(j.title, j.descriptionPlain),
    }));
};

/** "$250K – $400K • Offers Equity" -> "$250K – $400K" */
export function ashbySalary(summary?: string | null): string | null {
  if (!summary) return null;
  const first = summary.split("•")[0].trim();
  return /\d/.test(first) ? first : null;
}

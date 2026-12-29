import { fetchJson, formatRange, toIso } from "../http";
import type { Scraper } from "../types";

interface LeverJob {
  id: string;
  text: string;
  hostedUrl: string;
  createdAt?: number;
  categories?: { location?: string; allLocations?: string[] };
  /** Two-letter code of the main location. */
  country?: string | null;
  workplaceType?: string;
  salaryRange?: { min?: number; max?: number; currency?: string; interval?: string };
}

/** https://github.com/lever/postings-api — public, no auth. */
export const lever: Scraper = async (c) => {
  const jobs = await fetchJson<LeverJob[]>(
    `https://api.lever.co/v0/postings/${encodeURIComponent(c.slug!)}?mode=json`,
  );
  return jobs.map((j) => ({
    companyId: c.id,
    companyName: c.name,
    jobId: j.id,
    title: j.text.trim(),
    url: j.hostedUrl,
    postedAt: toIso(j.createdAt),
    salary:
      j.salaryRange && (!j.salaryRange.interval || /year|annual/i.test(j.salaryRange.interval))
        ? formatRange(j.salaryRange.min, j.salaryRange.max, j.salaryRange.currency)
        : null,
    locations: (j.categories?.allLocations?.length ? j.categories.allLocations : [j.categories?.location ?? ""]).map((text, i) => ({
      text,
      country: i === 0 ? (j.country ?? undefined) : undefined,
    })),
    remote: j.workplaceType === "remote",
  }));
};

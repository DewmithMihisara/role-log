import { fetchJson, toIso } from "../http";
import type { Scraper } from "../types";

interface WorkableJob {
  shortcode: string;
  title: string;
  url: string;
  published_on?: string;
  created_at?: string;
  country?: string;
  locations?: { country?: string; countryCode?: string }[];
  telecommuting?: boolean;
}

/** Public widget API used by Workable's own embeddable job board. */
export const workable: Scraper = async (c) => {
  const data = await fetchJson<{ jobs: WorkableJob[] }>(
    `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(c.slug!)}`,
  );
  return data.jobs.map((j) => ({
    companyId: c.id,
    companyName: c.name,
    jobId: j.shortcode,
    title: j.title.trim(),
    url: j.url,
    postedAt: toIso(j.published_on ?? j.created_at),
    salary: null,
    locations: (j.locations?.length ? j.locations : [{ country: j.country, countryCode: undefined }]).map((l) => ({ country: l.countryCode || l.country })),
    remote: j.telecommuting,
  }));
};

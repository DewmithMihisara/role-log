import { fetchJson, toIso } from "../http";
import type { Job, Scraper } from "../types";

interface SrPage {
  totalFound: number;
  content: { id: string; name: string; releasedDate?: string; location?: { country?: string; fullLocation?: string; remote?: boolean } }[];
}

const PAGE = 100;
const MAX_JOBS = 1000;

/** https://developers.smartrecruiters.com/docs/posting-api — public, no auth. */
export const smartrecruiters: Scraper = async (c) => {
  const slug = encodeURIComponent(c.slug!);
  const out: Job[] = [];
  for (let offset = 0; offset < MAX_JOBS; offset += PAGE) {
    const page = await fetchJson<SrPage>(
      `https://api.smartrecruiters.com/v1/companies/${slug}/postings?limit=${PAGE}&offset=${offset}`,
    );
    for (const j of page.content) {
      out.push({
        companyId: c.id,
        companyName: c.name,
        jobId: j.id,
        title: j.name.trim(),
        url: `https://jobs.smartrecruiters.com/${slug}/${j.id}`,
        postedAt: toIso(j.releasedDate),
        salary: null,
        locations: [{ text: j.location?.country ? undefined : j.location?.fullLocation, country: j.location?.country }],
        remote: j.location?.remote,
      });
    }
    if (offset + PAGE >= page.totalFound) break;
  }
  return out;
};

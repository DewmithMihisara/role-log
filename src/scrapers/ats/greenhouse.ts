import { fetchJson, toIso } from "../http";
import { htmlToText, requiredYears } from "../experience";
import type { Scraper } from "../types";

interface GhJob {
  id: number;
  title: string;
  absolute_url: string;
  first_published?: string | null;
  updated_at?: string | null;
  /** Escaped HTML. Only with content=true. */
  content?: string;
  location?: { name?: string | null } | null;
}

/** https://developers.greenhouse.io/job-board.html — public, no auth. */
export const greenhouse: Scraper = async (c, { details } = {}) => {
  const data = await fetchJson<{ jobs: GhJob[] }>(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(c.slug!)}/jobs${details ? "?content=true" : ""}`,
  );
  return data.jobs.map((j) => ({
    companyId: c.id,
    companyName: c.name,
    jobId: String(j.id),
    title: j.title.trim(),
    url: j.absolute_url,
    // first_published = when the job went live. updated_at changes on every edit, so it's not used.
    postedAt: toIso(j.first_published),
    salary: null,
    locations: j.location?.name ? [{ text: j.location.name }] : [],
    minYears: requiredYears(j.title, htmlToText(j.content ?? "")),
  }));
};

import type { Scraper } from "../types";
import { absUrl, idFromUrl, loadHtml } from "./helpers";

/**
 * Template for a company whose careers page is NOT on a supported ATS.
 * Copy this file, rename the export, and change the selectors.
 *
 * Sites usually don't publish a posted date. Leave postedAt as null and the runner
 * will use "first time we saw this job" instead (see run.ts / seen_jobs table).
 */
export const example: Scraper = async (c) => {
  const $ = await loadHtml(c.careersUrl);
  return $("a.job-link") // <- the element that links to each job
    .toArray()
    .map((el) => {
      const url = absUrl($(el).attr("href") ?? "", c.careersUrl);
      return {
        companyId: c.id,
        companyName: c.name,
        jobId: idFromUrl(url),
        title: $(el).text().trim(),
        url,
        postedAt: null,
        salary: null,
      };
    })
    .filter((j) => j.title && j.url);
};

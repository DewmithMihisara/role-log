import pLimit from "p-limit";
import { settings } from "@config";
import { fetchJson } from "./http";
import { scraperFor } from "./registry";
import type { CompanyConfig } from "./types";

export interface RoleCount {
  companyId: string;
  /** All open jobs on the board, or null if it couldn't be checked. */
  count: number | null;
}

/** Count the open jobs of each company. One failing board doesn't affect the others. */
export async function countOpenRoles(companies: CompanyConfig[]): Promise<RoleCount[]> {
  const limit = pLimit(settings.concurrency);
  return Promise.all(
    companies.map((c) =>
      limit(async () => {
        try {
          return { companyId: c.id, count: await countOne(c) };
        } catch (e) {
          console.warn(`[counts] ${c.id}:`, e instanceof Error ? e.message : e);
          return { companyId: c.id, count: null };
        }
      }),
    ),
  );
}

async function countOne(c: CompanyConfig): Promise<number> {
  // The normal scraper stops at 1,000 jobs here, and the API reports the total anyway.
  if (c.ats === "smartrecruiters" && c.slug) {
    const url = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(c.slug)}/postings?limit=1`;
    return (await fetchJson<{ totalFound: number }>(url)).totalFound;
  }
  return (await scraperFor(c)(c)).length;
}

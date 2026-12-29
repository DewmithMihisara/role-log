import { fetchJson, formatRange, toIso } from "../http";
import { htmlToText, requiredYears } from "../experience";
import type { Scraper } from "../types";

interface RecruiteeOffer {
  id: number;
  title: string;
  careers_url: string;
  published_at?: string;
  created_at?: string;
  location?: string;
  country_code?: string;
  locations?: { country_code?: string }[];
  remote?: boolean;
  description?: string | null;
  requirements?: string | null;
  salary?: { min?: string; max?: string; currency?: string; period?: string } | null;
}

/** https://docs.recruitee.com/reference/offers — public careers-site API. */
export const recruitee: Scraper = async (c) => {
  const data = await fetchJson<{ offers: RecruiteeOffer[] }>(
    `https://${encodeURIComponent(c.slug!)}.recruitee.com/api/offers/`,
  );
  return data.offers.map((o) => ({
    companyId: c.id,
    companyName: c.name,
    jobId: String(o.id),
    title: o.title.trim(),
    url: o.careers_url,
    postedAt: toIso(o.published_at ?? o.created_at),
    salary:
      o.salary && /year/i.test(o.salary.period ?? "")
        ? formatRange(Number(o.salary.min) || null, Number(o.salary.max) || null, o.salary.currency)
        : null,
    // The country codes are exact, so the text is only used without them.
    locations: o.locations?.some((l) => l.country_code)
      ? o.locations.map((l) => ({ country: l.country_code }))
      : [{ text: o.country_code ? undefined : o.location, country: o.country_code }],
    remote: o.remote,
    minYears: requiredYears(o.title, htmlToText(`${o.description ?? ""}\n${o.requirements ?? ""}`)),
  }));
};

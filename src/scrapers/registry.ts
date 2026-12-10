import { ashby } from "./ats/ashby";
import { greenhouse } from "./ats/greenhouse";
import { lever } from "./ats/lever";
import { recruitee } from "./ats/recruitee";
import { smartrecruiters } from "./ats/smartrecruiters";
import { workable } from "./ats/workable";
import { customScrapers } from "./custom";
import type { AtsType, CompanyConfig, Scraper } from "./types";

export const atsScrapers: Record<Exclude<AtsType, "custom">, Scraper> = {
  greenhouse,
  lever,
  ashby,
  workable,
  smartrecruiters,
  recruitee,
};

export function scraperFor(c: CompanyConfig): Scraper {
  if (c.ats === "custom") {
    const s = c.custom && customScrapers[c.custom];
    if (!s) throw new Error(`No custom scraper registered for "${c.custom}" (company ${c.id})`);
    return s;
  }
  if (!c.slug) throw new Error(`Company ${c.id} uses ${c.ats} but has no slug`);
  return atsScrapers[c.ats];
}

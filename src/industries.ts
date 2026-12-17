import { companies } from "@config";
import { aiCompanies } from "../companies.ai";
import { climateCompanies } from "../companies.climate";
import { edtechCompanies } from "../companies.edtech";
import { fintechCompanies } from "../companies.fintech";
import { healthtechCompanies } from "../companies.healthtech";
import type { CompanyConfig, Industry } from "./scrapers/types";

export interface IndustryInfo {
  id: Industry;
  label: string;
  /** Default headline of the post. */
  headline: string;
  companies: CompanyConfig[];
}

/** An industry's own file plus the companies from companies.config.ts tagged with it. */
const list = (id: Industry, own: CompanyConfig[]) =>
  [...own, ...companies.filter((c) => c.industry === id)].filter((c) => c.active !== false);

export const industries: IndustryInfo[] = [
  { id: "fintech", label: "Fintech", headline: "Who’s hiring in fintech", companies: list("fintech", fintechCompanies) },
  { id: "edtech", label: "Edtech", headline: "Who’s hiring in edtech", companies: list("edtech", edtechCompanies) },
  { id: "healthtech", label: "Healthtech", headline: "Who’s hiring in healthtech", companies: list("healthtech", healthtechCompanies) },
  { id: "ai", label: "AI", headline: "Who’s hiring in AI", companies: list("ai", aiCompanies) },
  { id: "climate", label: "Climate & energy", headline: "Who’s hiring in climate", companies: list("climate", climateCompanies) },
];

/** Every company of the Post generator by id. */
export const postCompanies = new Map(industries.flatMap((i) => i.companies).map((c) => [c.id, c]));

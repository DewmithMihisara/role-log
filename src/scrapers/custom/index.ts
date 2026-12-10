import type { Scraper } from "../types";
import { example } from "./example";

/**
 * Custom (non-ATS) scrapers. Key = value of `custom` in companies.config.ts.
 * To add one: copy example.ts, adjust selectors, register it here.
 */
export const customScrapers: Record<string, Scraper> = {
  example,
};

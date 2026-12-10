import * as cheerio from "cheerio";
import { fetchText } from "../http";

/**
 * Fetch a server-rendered page and parse it with cheerio (jQuery-like API).
 * Use this first — it's fast. Only fall back to `withBrowser` when the job list
 * is rendered by JavaScript and not present in the raw HTML.
 */
export async function loadHtml(url: string) {
  return cheerio.load(await fetchText(url));
}

/** Resolve a possibly-relative href against the page URL. */
export function absUrl(href: string, base: string): string {
  return new URL(href, base).toString();
}

/** Stable-ish id from a job URL when the site has no explicit id (last path segment). */
export function idFromUrl(url: string): string {
  const u = new URL(url);
  const parts = u.pathname.split("/").filter(Boolean);
  return parts.at(-1) ?? u.pathname;
}

/**
 * Run code in a headless Chromium page. Playwright is NOT installed by default (it downloads
 * ~150MB of browsers). The first time a custom scraper needs it, run:
 *   npm i -D playwright && npx playwright install chromium
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function withBrowser<T>(fn: (page: any) => Promise<T>): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let pw: any;
  try {
    const mod = "playwright"; // variable specifier: optional dependency, not bundled
    pw = await import(/* webpackIgnore: true */ mod);
  } catch {
    throw new Error("Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium");
  }
  const browser = await pw.chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    return await fn(page);
  } finally {
    await browser.close();
  }
}

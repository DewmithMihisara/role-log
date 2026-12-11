/**
 * CLI scrape (useful for testing a single company):
 *   npm run scrape                      -> all companies
 *   npm run scrape:one -- e2b render    -> only these ids
 *   npm run scrape -- --days 7          -> custom window
 * Does NOT mark anything as used.
 */
import "./env";
import { getDb } from "@/db/client";
import { runScrape } from "@/scrapers/run";

const args = process.argv.slice(2);
let recentDays: number | undefined;
const only: string[] = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--days") recentDays = Number(args[++i]);
  else only.push(args[i]);
}

const res = await runScrape({ db: await getDb(), recentDays, only });
for (const r of res.results) {
  const head = `${r.companyName} [${r.companyId}] — ${r.totalOpen} open, ${r.candidates.length} new (${r.ms}ms)`;
  if (r.error) {
    console.log(`✗ ${head}\n    ERROR: ${r.error}`);
    continue;
  }
  console.log(`✓ ${head}`);
  for (const c of r.candidates) {
    console.log(`    ${c.selected ? "[x]" : "[ ]"} ${c.title}${c.salary ? ` (${c.salary})` : ""} — ${c.effectiveDate.slice(0, 10)} — ${c.url}`);
  }
}
process.exit(0);

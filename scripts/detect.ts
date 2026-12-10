/**
 * Find the ATS + slug behind a careers page:
 *   npm run detect -- https://e2b.dev/careers
 */
import { detect } from "@/scrapers/detect";

const urls = process.argv.slice(2);
if (!urls.length) {
  console.log("Usage: npm run detect -- <careers url> [more urls...]");
  process.exit(1);
}

for (const url of urls) {
  console.log(`\n${url}`);
  const found = await detect(url);
  if (!found.length) {
    console.log("  No supported ATS found. This company needs a custom scraper (src/scrapers/custom).");
    continue;
  }
  for (const d of found) {
    console.log(`  ✓ ${d.ats} / slug "${d.slug}" — ${d.jobCount} open jobs (found via ${d.how})`);
    if (d.sampleUrl) console.log(`    sample job: ${d.sampleUrl}`);
    if (d.how === "guess") console.log("    ⚠ guessed from the domain — open the sample job to confirm it is the right company");
  }
  const best = found[0];
  const host = new URL(url).hostname.replace(/^(www|careers|jobs)\./, "").split(".")[0];
  console.log(
    `  Config line:\n  { id: "${host}", name: "${host}", careersUrl: "${url}", ats: "${best.ats}", slug: "${best.slug}" },`,
  );
}

import { json, readJson, withAuth } from "@/auth/session";
import { postCompanies } from "@/industries";
import { MAX_PER_REQUEST } from "@/post/settings";
import { countOpenRoles } from "@/scrapers/counts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** POST { companyIds } -> open role count of each company, scraped now. */
export const POST = withAuth(async (req) => {
  const body = await readJson<{ companyIds?: unknown }>(req, 16 * 1024);
  const ids = new Set<unknown>(Array.isArray(body?.companyIds) ? body.companyIds : []);
  // Only companies from our own config.
  const list = [...postCompanies.values()].filter((c) => ids.has(c.id));
  if (!list.length) return json({ error: "Select at least one company" }, 400);
  if (list.length > MAX_PER_REQUEST) return json({ error: `At most ${MAX_PER_REQUEST} companies per request` }, 400);
  return json({ results: await countOpenRoles(list) });
});

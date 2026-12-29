import { companies } from "@config";
import { getDb } from "@/db/client";
import { json, readJson, withAuth } from "@/auth/session";
import { countries as knownCountries } from "@/geo/countries";
import { EXPERIENCE_OPTIONS } from "@/scrapers/experience";
import type { RoleFilter } from "@/scrapers/role";
import { runBatch } from "@/scrapers/run";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const COUNTRY_CODES = new Set(knownCountries.map((c) => c.code));
const ROLES: RoleFilter[] = ["all", "tech", "non-tech"];

/**
 * POST { companyIds, recentDays, role, countries, experience } -> check these companies in order until
 * 10 have new jobs. `countries` are ISO codes; empty means all countries. For the next 10, send the ids not in the returned results.
 */
export const POST = withAuth(async (req) => {
  const body = await readJson<{ companyIds?: unknown; recentDays?: unknown; role?: unknown; countries?: unknown; experience?: unknown }>(req, 64 * 1024);
  const ids = new Set(Array.isArray(body?.companyIds) ? body.companyIds : []);
  // Only companies from our own config, in config order.
  const list = companies.filter((c) => c.active !== false && ids.has(c.id));
  if (!list.length) return json({ error: "Select at least one company" }, 400);

  const days = Number(body?.recentDays);
  const recentDays = Number.isFinite(days) && days > 0 && days <= 90 ? Math.floor(days) : undefined;
  const role = ROLES.find((r) => r === body?.role) ?? "all";
  const experience = EXPERIENCE_OPTIONS.find((o) => o.value === body?.experience)?.value ?? "any";
  const wanted: unknown[] = Array.isArray(body?.countries) ? body.countries : [];
  const countries = new Set(wanted.filter((c): c is string => typeof c === "string" && COUNTRY_CODES.has(c)));
  if (wanted.length && !countries.size) return json({ error: "Unknown country" }, 400);
  return json({ results: await runBatch({ db: await getDb(), companies: list, recentDays, filters: { role, countries, experience } }) });
});

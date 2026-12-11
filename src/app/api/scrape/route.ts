import { getDb } from "@/db/client";
import { json, readJson, withAuth } from "@/auth/session";
import { runScrape } from "@/scrapers/run";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** POST { recentDays } -> scrape all companies and return new candidate jobs. */
export const POST = withAuth(async (req) => {
  const body = (await readJson<{ recentDays?: unknown }>(req, 1024)) ?? {};
  const days = Number(body.recentDays);
  const recentDays = Number.isFinite(days) && days > 0 && days <= 90 ? Math.floor(days) : undefined;
  return json(await runScrape({ db: await getDb(), recentDays }));
});

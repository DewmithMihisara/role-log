import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { runScrape } from "@/scrapers/run";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { recentDays?: number };
  const recentDays = Number(body.recentDays) > 0 ? Number(body.recentDays) : undefined;
  const result = await runScrape({ db: getDb(), recentDays });
  return NextResponse.json(result);
}

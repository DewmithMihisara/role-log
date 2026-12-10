import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { listUsedJobs, saveBatch, type SaveJobInput } from "@/db/usedJobsRepo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/used-jobs?page=1&pageSize=20&q=search */
export function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  return NextResponse.json(listUsedJobs(getDb(), Number(p.get("page")), Number(p.get("pageSize")), p.get("q") ?? ""));
}

/** POST { caption, jobs[] } — mark jobs as used for a new post. */
export async function POST(req: Request) {
  const body = (await req.json()) as { caption?: string; jobs?: SaveJobInput[] };
  const jobs = (body.jobs ?? []).filter((j) => j && j.companyId && j.jobId && j.title && j.url);
  if (!body.caption || !jobs.length) {
    return NextResponse.json({ error: "caption and at least one job are required" }, { status: 400 });
  }
  const batchId = saveBatch(getDb(), body.caption, jobs);
  return NextResponse.json({ batchId, saved: jobs.length });
}

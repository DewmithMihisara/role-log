import { getDb } from "@/db/client";
import { json, readJson, withAuth } from "@/auth/session";
import { listUsedJobs, saveBatch, type SaveJobInput } from "@/db/usedJobsRepo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/used-jobs?page=1&pageSize=20&q=search */
export const GET = withAuth(async (req) => {
  const p = req.nextUrl.searchParams;
  return json(await listUsedJobs(await getDb(), Number(p.get("page")), Number(p.get("pageSize")), p.get("q") ?? ""));
});

const str = (v: unknown, max: number) => (typeof v === "string" && v.length > 0 && v.length <= max ? v : null);
const httpUrl = (v: unknown) => {
  const s = str(v, 2048);
  try {
    return s && /^https?:$/.test(new URL(s).protocol) ? s : null;
  } catch {
    return null;
  }
};

/** POST { caption, jobs[] } — mark jobs as used for a new post. */
export const POST = withAuth(async (req, user) => {
  const body = await readJson<{ caption?: unknown; jobs?: unknown }>(req);
  const caption = str(body?.caption, 10_000);
  const raw = Array.isArray(body?.jobs) ? (body.jobs as Record<string, unknown>[]).slice(0, 500) : [];
  const jobs: SaveJobInput[] = [];
  for (const j of raw) {
    if (!j || typeof j !== "object") continue;
    const companyId = str(j.companyId, 100), jobId = str(j.jobId, 200), companyName = str(j.companyName, 200);
    const title = str(j.title, 500), url = httpUrl(j.url);
    if (!companyId || !jobId || !companyName || !title || !url) continue;
    jobs.push({ companyId, jobId, companyName, title, url, salary: str(j.salary, 200), postedAt: str(j.postedAt, 40) });
  }
  if (!caption || !jobs.length) return json({ error: "caption and at least one job are required" }, 400);
  const batchId = await saveBatch(await getDb(), caption, jobs, user.id);
  return json({ batchId, saved: jobs.length });
});

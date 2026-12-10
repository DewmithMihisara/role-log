import { count, desc, like, or } from "drizzle-orm";
import type { Db } from "./client";
import { postBatches, usedJobs } from "./schema";

export interface SaveJobInput {
  companyId: string;
  jobId: string;
  companyName: string;
  title: string;
  url: string;
  salary?: string | null;
  postedAt?: string | null;
}

/** Save a generated post and mark its jobs as used, in one transaction. */
export function saveBatch(db: Db, caption: string, jobs: SaveJobInput[], now = new Date()) {
  const usedAt = now.toISOString();
  return db.transaction((tx) => {
    const batch = tx
      .insert(postBatches)
      .values({ createdAt: usedAt, caption, jobCount: jobs.length })
      .returning({ id: postBatches.id })
      .get();
    if (jobs.length) {
      tx.insert(usedJobs)
        .values(
          jobs.map((j) => ({
            companyId: j.companyId,
            jobId: j.jobId,
            companyName: j.companyName,
            title: j.title,
            url: j.url,
            salary: j.salary ?? null,
            postedAt: j.postedAt ?? null,
            usedAt,
            batchId: batch.id,
          })),
        )
        .onConflictDoNothing()
        .run();
    }
    return batch.id;
  });
}

export interface UsedJobsPage {
  rows: (typeof usedJobs.$inferSelect)[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** DB-level pagination: LIMIT/OFFSET + COUNT(*), optional search on company/title. */
export function listUsedJobs(db: Db, page = 1, pageSize = 20, search = ""): UsedJobsPage {
  pageSize = Math.min(Math.max(1, Math.floor(pageSize) || 20), 100);
  page = Math.max(1, Math.floor(page) || 1);
  const q = search.trim();
  const where = q ? or(like(usedJobs.companyName, `%${q}%`), like(usedJobs.title, `%${q}%`)) : undefined;

  const total = db.select({ n: count() }).from(usedJobs).where(where).get()?.n ?? 0;
  const rows = db
    .select()
    .from(usedJobs)
    .where(where)
    .orderBy(desc(usedJobs.usedAt), usedJobs.companyName, usedJobs.title)
    .limit(pageSize)
    .offset((page - 1) * pageSize)
    .all();

  return { rows, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

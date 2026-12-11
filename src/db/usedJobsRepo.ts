import { count, desc, eq, getTableColumns, ilike, or } from "drizzle-orm";
import type { Db } from "./client";
import { postBatches, usedJobs, users } from "./schema";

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
export async function saveBatch(db: Db, caption: string, jobs: SaveJobInput[], userId: number | null = null, now = new Date()): Promise<number> {
  const usedAt = now.toISOString();
  return db.transaction(async (tx) => {
    const [batch] = await tx
      .insert(postBatches)
      .values({ createdAt: usedAt, caption, jobCount: jobs.length, createdBy: userId })
      .returning({ id: postBatches.id });
    if (jobs.length) {
      await tx
        .insert(usedJobs)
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
            usedBy: userId,
          })),
        )
        .onConflictDoNothing();
    }
    return batch.id;
  });
}

export interface UsedJobsPage {
  rows: (typeof usedJobs.$inferSelect & { usedByUsername: string | null })[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** Escape LIKE wildcards so user search text is matched literally. */
const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** DB-level pagination: LIMIT/OFFSET + COUNT(*), optional case-insensitive search on company/title. */
export async function listUsedJobs(db: Db, page = 1, pageSize = 20, search = ""): Promise<UsedJobsPage> {
  pageSize = Math.min(Math.max(1, Math.floor(pageSize) || 20), 100);
  page = Math.max(1, Math.floor(page) || 1);
  const q = likeEscape(search.trim().slice(0, 100));
  const where = q ? or(ilike(usedJobs.companyName, `%${q}%`), ilike(usedJobs.title, `%${q}%`)) : undefined;

  const [{ n: total }] = await db.select({ n: count() }).from(usedJobs).where(where);
  const rows = await db
    .select({ ...getTableColumns(usedJobs), usedByUsername: users.username })
    .from(usedJobs)
    .leftJoin(users, eq(users.id, usedJobs.usedBy))
    .where(where)
    .orderBy(desc(usedJobs.usedAt), usedJobs.companyName, usedJobs.title)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return { rows, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

/**
 * One-off: copy the old local SQLite data (data/rolelog.db) into Postgres (Supabase).
 *   npm run migrate:sqlite [-- path/to/rolelog.db]
 * Safe to run more than once (existing rows are skipped).
 */
import "./env";
import Database from "better-sqlite3";
import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { postBatches, seenJobs, usedJobs } from "@/db/schema";

const file = process.argv[2] ?? "data/rolelog.db";
const lite = new Database(file, { readonly: true, fileMustExist: true });
const db = await getDb();

type Row = Record<string, unknown>;
const all = (q: string) => lite.prepare(q).all() as Row[];

async function insertChunks<T>(rows: T[], insert: (chunk: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += 500) await insert(rows.slice(i, i + 500));
}

const batches = all("SELECT * FROM post_batches").map((r) => ({
  id: Number(r.id), createdAt: String(r.created_at), caption: String(r.caption), jobCount: Number(r.job_count),
}));
await insertChunks(batches, (c) => db.insert(postBatches).values(c).onConflictDoNothing());
// Keep generating ids after the migrated ones.
await db.execute(sql`SELECT setval(pg_get_serial_sequence('post_batches', 'id'), GREATEST((SELECT MAX(id) FROM post_batches), 1))`);

const used = all("SELECT * FROM used_jobs").map((r) => ({
  companyId: String(r.company_id), jobId: String(r.job_id), companyName: String(r.company_name), title: String(r.title),
  url: String(r.url), salary: (r.salary as string) ?? null, postedAt: (r.posted_at as string) ?? null,
  usedAt: String(r.used_at), batchId: r.batch_id == null ? null : Number(r.batch_id),
}));
await insertChunks(used, (c) => db.insert(usedJobs).values(c).onConflictDoNothing());

const seen = all("SELECT * FROM seen_jobs").map((r) => ({
  companyId: String(r.company_id), jobId: String(r.job_id), firstSeenAt: String(r.first_seen_at),
}));
await insertChunks(seen, (c) => db.insert(seenJobs).values(c).onConflictDoNothing());

const count = async (t: string) => Number(((await db.execute(sql.raw(`SELECT COUNT(*)::int AS n FROM ${t}`))) as unknown as { n: number }[])[0].n);
console.log(`SQLite → Postgres: ${batches.length} batches, ${used.length} used jobs, ${seen.length} seen jobs read.`);
console.log(`Postgres now has: ${await count("post_batches")} batches, ${await count("used_jobs")} used jobs, ${await count("seen_jobs")} seen jobs.`);
process.exit(0);

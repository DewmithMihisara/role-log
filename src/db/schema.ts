import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** One generated LinkedIn post. */
export const postBatches = sqliteTable("post_batches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  createdAt: text("created_at").notNull(),
  caption: text("caption").notNull(),
  jobCount: integer("job_count").notNull(),
});

/** Jobs already used in a post. Primary key = (company_id, job_id). */
export const usedJobs = sqliteTable(
  "used_jobs",
  {
    companyId: text("company_id").notNull(),
    jobId: text("job_id").notNull(),
    companyName: text("company_name").notNull(),
    title: text("title").notNull(),
    url: text("url").notNull(),
    salary: text("salary"),
    postedAt: text("posted_at"),
    usedAt: text("used_at").notNull(),
    batchId: integer("batch_id").references(() => postBatches.id),
  },
  (t) => [primaryKey({ columns: [t.companyId, t.jobId] })],
);

/**
 * Every job we have ever seen, with the first time we saw it.
 * Used as the "posted date" for sources that don't publish one (custom sites).
 */
export const seenJobs = sqliteTable(
  "seen_jobs",
  {
    companyId: text("company_id").notNull(),
    jobId: text("job_id").notNull(),
    firstSeenAt: text("first_seen_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.companyId, t.jobId] })],
);

/** Plain SQL used to create the tables on startup (no migration tool needed). */
export const DDL = `
CREATE TABLE IF NOT EXISTS post_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  caption TEXT NOT NULL,
  job_count INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS used_jobs (
  company_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  company_name TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  salary TEXT,
  posted_at TEXT,
  used_at TEXT NOT NULL,
  batch_id INTEGER REFERENCES post_batches(id),
  PRIMARY KEY (company_id, job_id)
);
CREATE INDEX IF NOT EXISTS used_jobs_used_at ON used_jobs(used_at DESC);
CREATE TABLE IF NOT EXISTS seen_jobs (
  company_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  first_seen_at TEXT NOT NULL,
  PRIMARY KEY (company_id, job_id)
);
`;

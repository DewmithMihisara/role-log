import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import postgres from "postgres";
import * as schema from "./schema";

/** Any Drizzle Postgres database (postgres-js in the app, PGlite in tests). */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/**
 * Connect to Postgres (Supabase). Use the *Transaction pooler* URI (port 6543):
 * it doesn't support prepared statements, hence `prepare: false`.
 * `max` matches the scrape concurrency so parallel queries each get their own
 * connection: pipelining several queries over one connection stalls behind Supavisor.
 */
export function openDb(url = process.env.DATABASE_URL): Db {
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  const client = postgres(url, {
    prepare: false,
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    onnotice: () => {}, // "already exists, skipping" etc.
  });
  return drizzle(client, { schema }) as unknown as Db;
}

/** Create tables if they don't exist yet (idempotent). */
export async function applySchema(db: Db) {
  for (const stmt of schema.DDL.split(";").map((s) => s.trim()).filter(Boolean)) {
    await db.execute(sql.raw(stmt));
  }
}

// One connection per server instance (also survives Next.js hot reloads).
const g = globalThis as unknown as { __rolelogDb?: Promise<Db> };
export function getDb(): Promise<Db> {
  return (g.__rolelogDb ??= (async () => {
    const db = openDb();
    await applySchema(db);
    return db;
  })().catch((e) => {
    g.__rolelogDb = undefined; // retry on next request
    throw e;
  }));
}

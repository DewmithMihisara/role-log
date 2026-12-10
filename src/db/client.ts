import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema>;

export function openDb(file = process.env.ROLELOG_DB ?? path.join(process.cwd(), "data", "rolelog.db")): Db {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(schema.DDL);
  return drizzle(sqlite, { schema });
}

// Reuse a single connection across Next.js hot reloads.
const g = globalThis as unknown as { __rolelogDb?: Db };
export function getDb(): Db {
  return (g.__rolelogDb ??= openDb());
}

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { applySchema, type Db } from "@/db/client";
import * as schema from "@/db/schema";

/** Fresh in-memory Postgres with the app schema applied. */
export async function testDb(): Promise<Db> {
  const db = drizzle(new PGlite(), { schema }) as unknown as Db;
  await applySchema(db);
  return db;
}

import { describe, expect, it } from "vitest";
import { listUsedJobs, saveBatch } from "@/db/usedJobsRepo";
import { createUser } from "@/auth/usersRepo";
import { testDb } from "./pgdb";

describe("usedJobsRepo", () => {
  it("saves with composite key and paginates in the DB", async () => {
    const db = await testDb();
    const jobs = Array.from({ length: 45 }, (_, i) => ({
      companyId: i % 2 ? "acme" : "globex", jobId: String(i), companyName: i % 2 ? "Acme" : "Globex", title: `Engineer ${i}`, url: `https://x/${i}`,
    }));
    const dew = await createUser(db, "dew", "password-123");
    await saveBatch(db, "caption", jobs, dew.id);
    // Same (company, job) again is ignored, not duplicated.
    await saveBatch(db, "caption 2", [jobs[0]]);

    const p1 = await listUsedJobs(db, 1, 20);
    expect(p1.total).toBe(45);
    expect(p1.totalPages).toBe(3);
    expect(p1.rows).toHaveLength(20);
    expect(p1.rows[0].usedByUsername).toBe("dew");
    expect((await listUsedJobs(db, 3, 20)).rows).toHaveLength(5);

    // Case-insensitive search; LIKE wildcards in the query are literal.
    expect((await listUsedJobs(db, 1, 100, "ACME")).total).toBe(22);
    expect((await listUsedJobs(db, 1, 100, "%")).total).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import { openDb } from "@/db/client";
import { listUsedJobs, saveBatch } from "@/db/usedJobsRepo";

describe("usedJobsRepo", () => {
  it("saves with composite key and paginates in the DB", () => {
    const db = openDb(":memory:");
    const jobs = Array.from({ length: 45 }, (_, i) => ({
      companyId: i % 2 ? "acme" : "globex", jobId: String(i), companyName: i % 2 ? "Acme" : "Globex", title: `Engineer ${i}`, url: `https://x/${i}`,
    }));
    saveBatch(db, "caption", jobs);
    // Same (company, job) again is ignored, not duplicated.
    saveBatch(db, "caption 2", [jobs[0]]);

    const p1 = listUsedJobs(db, 1, 20);
    expect(p1.total).toBe(45);
    expect(p1.totalPages).toBe(3);
    expect(p1.rows).toHaveLength(20);
    expect(listUsedJobs(db, 3, 20).rows).toHaveLength(5);

    const acme = listUsedJobs(db, 1, 100, "acme");
    expect(acme.total).toBe(22);
  });
});

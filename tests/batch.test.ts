import { beforeEach, describe, expect, it, vi } from "vitest";
import { companies as configured } from "@config";
import { seenJobs } from "@/db/schema";
import { saveBatch } from "@/db/usedJobsRepo";
import { isTechRole } from "@/scrapers/role";
import { runBatch } from "@/scrapers/run";
import type { CompanyConfig, Job } from "@/scrapers/types";
import { testDb } from "./pgdb";

/** Fake job boards: company id -> jobs, or an error. */
const boards = new Map<string, Job[] | Error>();
vi.mock("@/scrapers/registry", () => ({
  scraperFor: () => async (c: CompanyConfig) => {
    const b = boards.get(c.id) ?? [];
    if (b instanceof Error) throw b;
    return b;
  },
}));

const now = new Date("2026-12-10T12:00:00Z");
const company = (id: string): CompanyConfig => ({ id, name: id, careersUrl: "https://x", ats: "ashby", slug: id });
const job = (companyId: string, jobId: string, title = "Software Engineer", postedAt: string | null = "2026-12-10T00:00:00Z"): Job => ({
  companyId, companyName: companyId, jobId, title, url: `https://x/${jobId}`, postedAt,
});
const list = Array.from({ length: 40 }, (_, i) => company(`c${i}`));

beforeEach(() => boards.clear());

describe("runBatch", () => {
  it("skips companies without jobs until it has 10, then continues where it stopped", async () => {
    const db = await testDb();
    // Every second company has a job: c1, c3, c5...
    list.forEach((c, i) => i % 2 && boards.set(c.id, [job(c.id, "1")]));
    const first = await runBatch({ db, companies: list, now });
    expect(first.filter((r) => r.candidates.length)).toHaveLength(10);
    expect(first.at(-1)!.companyId).toBe("c19");

    const checked = new Set(first.map((r) => r.companyId));
    const second = await runBatch({ db, companies: list.filter((c) => !checked.has(c.id)), now });
    expect(second[0].companyId).toBe("c20");
    expect(second.filter((r) => r.candidates.length)).toHaveLength(10);
    expect(second.at(-1)!.companyId).toBe("c39");
  });

  it("counts and pre-ticks only the chosen role, but returns the other jobs too", async () => {
    const db = await testDb();
    boards.set("c0", [job("c0", "1", "Account Executive")]);
    boards.set("c1", [job("c1", "1", "Account Executive"), job("c1", "2", "Backend Engineer")]);
    boards.set("c2", [job("c2", "1", "Data Analyst")]);
    const res = await runBatch({ db, companies: list.slice(0, 3), now, filters: { role: "tech" }, want: 1 });
    expect(res.map((r) => r.companyId)).toEqual(["c0", "c1"]);
    expect(res[1].candidates.map((c) => [c.title, c.selected])).toEqual([["Account Executive", false], ["Backend Engineer", true]]);
  });

  it("keeps looking until enough companies have a job matching both role and country", async () => {
    const db = await testDb();
    const from = (c: string, title: string, text: string) => ({ ...job(c, title + text, title), locations: [{ text }] });
    boards.set("c0", [from("c0", "Backend Engineer", "New York")]);
    // The right country and the right role, but not in the same job.
    boards.set("c1", [from("c1", "Account Executive", "Paris"), from("c1", "Backend Engineer", "London")]);
    boards.set("c2", [from("c2", "Backend Engineer", "Remote, France; Remote, Spain")]);
    boards.set("c3", [from("c3", "Backend Engineer", "Remote - Global")]);
    boards.set("c4", [from("c4", "Backend Engineer", "Paris")]);
    const res = await runBatch({ db, companies: list.slice(0, 5), now, filters: { role: "tech", countries: new Set(["FR"]) }, want: 2 });
    expect(res.map((r) => [r.companyId, r.candidates.some((c) => c.selected)])).toEqual([["c0", false], ["c1", false], ["c2", true], ["c3", true]]);
  });

  it("counts only companies with a job in the experience range", async () => {
    const db = await testDb();
    boards.set("c0", [{ ...job("c0", "1"), minYears: 8 }]);
    boards.set("c1", [{ ...job("c1", "1"), minYears: null }]);
    boards.set("c2", [{ ...job("c2", "1"), minYears: 5 }, { ...job("c2", "2"), minYears: 10 }]);
    const res = await runBatch({ db, companies: list.slice(0, 4), now, filters: { experience: "3-5" }, want: 1 });
    expect(res.map((r) => r.candidates.map((c) => c.selected))).toEqual([[false], [false], [true, false]]);
  });

  it("keeps going when a board fails and hides used jobs", async () => {
    const db = await testDb();
    boards.set("c0", new Error("HTTP 500"));
    boards.set("c1", [job("c1", "used"), job("c1", "new")]);
    await saveBatch(db, "caption", [job("c1", "used")]);
    const res = await runBatch({ db, companies: list.slice(0, 2), now });
    expect(res[0].error).toBe("HTTP 500");
    expect(res[1].candidates.map((c) => c.jobId)).toEqual(["new"]);
  });

  it("stores first-seen dates only for undated jobs, with the first run as baseline", async () => {
    const db = await testDb();
    const one = [company("c0")];
    boards.set("c0", [job("c0", "dated"), job("c0", "old", "Engineer", null)]);
    expect((await runBatch({ db, companies: one, now }))[0].candidates.map((c) => c.jobId)).toEqual(["dated"]);
    expect((await db.select().from(seenJobs)).map((r) => r.jobId)).toEqual(["old"]);

    boards.set("c0", [job("c0", "old", "Engineer", null), job("c0", "fresh", "Engineer", null)]);
    expect((await runBatch({ db, companies: one, now }))[0].candidates.map((c) => c.jobId)).toEqual(["fresh"]);
  });
});

describe("isTechRole", () => {
  it.each(["Senior Software Engineer", "Data Analyst (compliance)", "Product Manager, Payroll", "Tech Lead, Payroll Engine", "IT Support Specialist", "Brand Designer", "Security Analyst"])("tech: %s", (t) =>
    expect(isTechRole(t)).toBe(true));
  it.each(["Account Executive", "Technical Recruiter", "Engineering Recruiter", "Product Marketing Manager", "HR Generalist", "Staff Accountant", "Delivery Driver"])("non-tech: %s", (t) =>
    expect(isTechRole(t)).toBe(false));
});

describe("companies config", () => {
  it("has unique ids and job boards", () => {
    expect(new Set(configured.map((c) => c.id)).size).toBe(configured.length);
    const keys = configured.map((c) => `${c.ats}:${(c.slug ?? c.custom ?? "").toLowerCase()}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

import { describe, expect, it } from "vitest";
import { selectCandidates } from "@/scrapers/filter";
import { jobKey } from "@/scrapers/match";
import type { Job } from "@/scrapers/types";

const now = new Date("2026-12-10T12:00:00Z");
const job = (id: string, postedAt: string | null, title = `Job ${id}`): Job => ({
  companyId: "c", companyName: "C", jobId: id, title, url: `https://x/${id}`, postedAt,
});
const base = { now, recentDays: 3, maxJobs: 2, used: new Set<string>(), firstSeen: new Map<string, string>() };

describe("selectCandidates", () => {
  it("keeps recent jobs, newest first, and pre-selects maxJobs", () => {
    const out = selectCandidates(
      [job("old", "2026-12-01T00:00:00Z"), job("a", "2026-12-09T00:00:00Z"), job("b", "2026-12-10T00:00:00Z"), job("c", "2026-12-08T00:00:00Z")],
      base,
    );
    expect(out.map((j) => j.jobId)).toEqual(["b", "a", "c"]);
    expect(out.map((j) => j.selected)).toEqual([true, true, false]);
  });

  it("drops already used jobs and duplicates", () => {
    const out = selectCandidates([job("a", "2026-12-09T00:00:00Z"), job("a", "2026-12-09T00:00:00Z"), job("b", "2026-12-09T00:00:00Z")], {
      ...base,
      used: new Set([jobKey("c", "b")]),
    });
    expect(out.map((j) => j.jobId)).toEqual(["a"]);
  });

  it("uses first-seen date for undated jobs and ignores undated jobs never seen", () => {
    const out = selectCandidates([job("x", null), job("y", null)], {
      ...base,
      firstSeen: new Map([[jobKey("c", "x"), "2026-12-10T00:00:00Z"]]),
    });
    expect(out.map((j) => [j.jobId, j.dateSource])).toEqual([["x", "first_seen"]]);
  });

  it("pre-selects only jobs open to the chosen countries, but returns the others", () => {
    const d = "2026-12-09T00:00:00Z";
    const from = (id: string, text: string) => ({ ...job(id, d), locations: [{ text }] });
    const out = selectCandidates([from("us", "Austin, TX"), from("de", "Berlin"), from("any", "Remote"), from("odd", "Atlantis")], { ...base, countries: new Set(["DE"]) });
    expect(out.map((j) => [j.jobId, j.countries, j.selected])).toEqual([["us", ["US"], false], ["de", ["DE"], true], ["any", "all", true], ["odd", null, false]]);
  });

  it("applies include/exclude title filters", () => {
    const d = "2026-12-09T00:00:00Z";
    const out = selectCandidates([job("1", d, "Senior Engineer"), job("2", d, "Sales Rep"), job("3", d, "Engineering Intern")], {
      ...base,
      include: ["engineer"],
      exclude: ["intern"],
    });
    expect(out.map((j) => j.jobId)).toEqual(["1"]);
  });
});

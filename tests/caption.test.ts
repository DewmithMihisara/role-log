import { describe, expect, it } from "vitest";
import { settings } from "@config";
import { buildCaption } from "@/caption/buildCaption";

describe("buildCaption", () => {
  it("matches the RoleLog post format", () => {
    const groups = Array.from({ length: 10 }, (_, i) => ({ companyName: `Co${i}`, jobs: [{ title: "SWE", url: `https://x/${i}` }] }));
    groups[0] = {
      companyName: "Humanoid",
      jobs: [
        { title: "Robot Learning Engineer", url: "https://a", salary: "$250K – $400K" },
        { title: "Senior System Engineer", url: "https://b" },
      ],
    } as never;
    const out = buildCaption(groups, settings);
    expect(out.startsWith("10+ Companies Hiring Across Multiple Roles\n\nHumanoid\n- Robot Learning Engineer ($250K – $400K) - https://a\n- Senior System Engineer - https://b\n\nCo1\n")).toBe(true);
    expect(out.endsWith("\n\n#Hiring #NowHiring #JobOpening #TechJobs #TechCareers #JobSearch #Careers")).toBe(true);
  });

  it("uses the exact count below 10 and skips empty companies", () => {
    const out = buildCaption(
      [{ companyName: "A", jobs: [{ title: "T", url: "u" }] }, { companyName: "B", jobs: [] }],
      settings,
    );
    expect(out.split("\n")[0]).toBe("1 Companies Hiring Across Multiple Roles");
    expect(out).not.toContain("\nB\n");
  });

  it("rounds down to a multiple of 5 above 10", () => {
    expect(settings.header(14)).toMatch(/^10\+/);
    expect(settings.header(15)).toMatch(/^15\+/);
  });

  it("returns empty string with no jobs", () => {
    expect(buildCaption([], settings)).toBe("");
  });
});

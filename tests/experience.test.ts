import { describe, expect, it } from "vitest";
import { htmlToText, matchesExperience, requiredYears } from "@/scrapers/experience";

describe("requiredYears", () => {
  it.each([
    ["5+ years of experience in sales", 5],
    ["Minimum 4–6 years of experience in CRM", 4],
    ["3 to 5 years' relevant experience", 3],
    ["At least five (5) years of experience", 5],
    ["Experience: 7+ years in business intelligence", 7],
    ["8+ years in business development", 8],
    ["5+ years advising families", 5],
    ["5+ years of employment law experience", 5],
    ["3-5+ years of combined, relevant experience", 3],
    ["Experience (2–3 Years)", 2],
    ["2.5 years of experience", 2],
    ["Up to 2 years of experience in accounting", 0],
    ["Expérience d’au moins 4 ans en management", 4],
    ["Mindestens 3 Jahre Berufserfahrung", 3],
    ["5 anos de experiência", 5],
    // All are needed, so the highest counts
    ["8+ years of software experience\n3+ years of Go experience", 8],
    // Nice-to-haves only count alone
    ["3+ years of experience\n10+ years of experience preferred", 3],
    ["6+ years of experience preferred", 6],
    // Not a requirement
    ["Our team has 15 years of experience in banking", null],
    ["Demand has grown over the last 5 years", null],
    ["We started five years ago", null],
    ["1-month sabbatical after 3 years of service", null],
    ["Your data is kept for up to 2 years in our candidate pool", null],
    ["4 years vesting with a 1 year cliff", null],
    ["You have experience with React", null],
  ])("%s -> %s", (text, years) => expect(requiredYears("Engineer", text)).toBe(years));

  it("counts internships and graduate roles as 0 unless the text says otherwise", () => {
    expect(requiredYears("Design Intern")).toBe(0);
    expect(requiredYears("Software Engineer, New Grad", "Join us")).toBe(0);
    expect(requiredYears("Internal Auditor")).toBeNull();
    expect(requiredYears("Graduate Program Manager", "5+ years of experience")).toBe(5);
  });

  it("reads escaped HTML", () => {
    expect(requiredYears("Engineer", htmlToText("&lt;ul&gt;&lt;li&gt;&lt;strong&gt;6+&lt;/strong&gt;&amp;nbsp;years of experience&lt;/li&gt;&lt;/ul&gt;"))).toBe(6);
  });
});

describe("matchesExperience", () => {
  it("puts jobs in one range by their minimum", () => {
    const ranges = ["0-2", "3-5", "6-9", "10+"] as const;
    const of = (y: number | null) => ranges.filter((r) => matchesExperience(y, r)).join();
    expect([0, 2, 3, 5, 6, 9, 10, 15, null].map(of)).toEqual(["0-2", "0-2", "3-5", "3-5", "6-9", "6-9", "10+", "10+", ""]);
    expect(matchesExperience(null, "any")).toBe(true);
  });
});

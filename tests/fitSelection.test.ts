import { describe, expect, it } from "vitest";
import { buildCaption, LINKEDIN_LIMIT } from "@/caption/buildCaption";
import { fitSelection } from "@/caption/fitSelection";

const options = { header: (n: number) => `${n} Companies`, hashtags: ["#Hiring"] };
const group = (name: string, urlLength = 100) => ({ companyName: name, jobs: [{ title: "Engineer", url: "x".repeat(urlLength) }] });

describe("fitSelection", () => {
  it("keeps companies in order while the caption fits", () => {
    const groups = Array.from({ length: 60 }, (_, i) => group(`Company ${i}`));
    const fits = fitSelection([], groups, options);
    const kept = groups.filter((_, i) => fits[i]);
    expect(fits[0]).toBe(true);
    expect(fits.at(-1)).toBe(false);
    expect(buildCaption(kept, options).length).toBeLessThanOrEqual(LINKEDIN_LIMIT);
  });

  it("counts what is already selected and ignores empty companies", () => {
    expect(fitSelection([group("Big", 2900)], [group("New")], options)).toEqual([false]);
    expect(fitSelection([], [{ companyName: "Empty", jobs: [] }], options)).toEqual([false]);
  });
});

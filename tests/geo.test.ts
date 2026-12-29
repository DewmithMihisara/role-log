import { describe, expect, it } from "vitest";
import { countries } from "@/geo/countries";
import { matchesCountries } from "@/geo/match";
import { AMBIGUOUS, CITIES, REGIONS } from "@/geo/places";
import { jobCountries } from "@/geo/resolve";
import { shapes } from "@/geo/world";

const at = (text: string, country?: string, remote = false) => {
  const c = jobCountries({ locations: [{ text, country }], remote });
  return Array.isArray(c) ? c.sort().join(" ") : c;
};

describe("jobCountries", () => {
  it.each([
    // Everywhere
    ["Remote - Global", "all"],
    ["Worldwide", "all"],
    ["Anywhere", "all"],
    ["Remote (Worldwide)", "all"],
    ["Remote", "all"],
    ["Fully remote", "all"],
    // Remote with countries: only those
    ["Remote, Canada; Remote, India", "CA IN"],
    ["Remote Ireland; Remote, France", "FR IE"],
    ["Remote - US", "US"],
    ["Remote (US, Canada)", "CA US"],
    ["Anywhere in France", "FR"],
    ["Santa Clara, CA or Remote", "US"],
    ["Cardiff, London or Remote (UK)", "GB"],
    ["Dublin or Germany (Berlin or Remote)", "DE IE"],
    ["Remote - DACH", "AT CH DE"],
    ["Remote, North America", "CA MX US"],
    ["EMEA - London", "GB"],
    // Cities, states and codes
    ["SF, NYC", "US"],
    ["SF, NYC, London, UK", "GB US"],
    ["San Francisco, CA | New York City, NY", "US"],
    ["Livingston, NJ / New York, NY / Sunnyvale, CA", "US"],
    ["Toronto, Ontario, Canada", "CA"],
    ["Toronto, CA", "CA"],
    ["London", "GB"],
    ["London, ON", "CA"],
    ["Cambridge", "GB"],
    ["Cambridge, MA USA", "US"],
    ["US - Cambridge", "US"],
    ["Atlanta, Georgia, United States", "US"],
    ["Atlanta, Georgia", "US"],
    ["Tbilisi, Georgia", "GE"],
    ["Georgia", "GE"],
    ["Portland, OR", "US"],
    ["London OR Dublin", "GB IE"],
    ["Poland OR Romania OR Dublin", "IE PL RO"],
    ["Indianapolis, IN", "US"],
    ["Bangalore, IN", "IN"],
    ["Berlin, DE", "DE"],
    ["Wilmington, DE", "US"],
    ["SG - Singapore", "SG"],
    ["US-SF, US-Seattle, US-West-Remote", "US"],
    ["Hong Kong; Singapore; Taiwan", "HK SG TW"],
    ["São Paulo", "BR"],
    ["Port of Spain, Trinidad and Tobago", "TT"],
    ["La Rochelle, France", "FR"],
    ["Athens, Georgia", "US"],
    ["Florida; Georgia; Texas", "US"],
    ["Beaverton, OR", "US"],
    ["Salem, OR, USA", "US"],
    ["Berlin 🇩🇪", "DE"],
    // Unknown
    ["Remote - Atlantis", null],
    ["Atlantis", null],
    ["", null],
  ])("%s -> %s", (text, expected) => expect(at(text)).toBe(expected));

  it("uses the board's country only when the text has none", () => {
    expect(at("Remote", "United States")).toBe("US");
    expect(at("Weirton HQ2", "USA")).toBe("US");
    expect(at("Santa Clara", "India")).toBe("US");
    expect(at("", "sg")).toBe("SG");
  });

  it("uses the board's country to tell places with the same name apart", () => {
    expect(at("Birmingham", "United States")).toBe("US");
    expect(at("Georgia", "US")).toBe("US");
    expect(at("DE Remote", "Germany")).toBe("DE");
    expect(at("London", "Spain")).toBe("GB");
  });

  it("joins several locations and handles jobs without any", () => {
    expect(jobCountries({ locations: [{ text: "Paris" }, { text: "Remote" }, { text: "Berlin" }] })).toEqual(["FR", "DE"]);
    expect(jobCountries({ locations: [{ text: "Paris" }, { text: "Remote - Global" }] })).toBe("all");
    expect(jobCountries({ locations: [], remote: true })).toBe("all");
    expect(jobCountries({})).toBeNull();
  });
});

describe("matchesCountries", () => {
  it("lets everything through without a selection", () => {
    for (const c of [["US"], "all" as const, null]) expect(matchesCountries(c, new Set())).toBe(true);
  });
  it("matches the selection and global jobs, not unknown ones", () => {
    const s = new Set(["CA", "IN"]);
    expect(matchesCountries(["US", "CA"], s)).toBe(true);
    expect(matchesCountries(["US"], s)).toBe(false);
    expect(matchesCountries("all", s)).toBe(true);
    expect(matchesCountries(null, s)).toBe(false);
  });
});

describe("country data", () => {
  it("has a map shape or dot for every country", () => {
    expect(shapes.map((s) => s.code).sort()).toEqual(countries.map((c) => c.code).sort());
    expect(shapes.filter((s) => !s.d && !s.dot)).toEqual([]);
  });
  it("only uses known codes", () => {
    const known = new Set(countries.map((c) => c.code));
    const used = [...Object.keys(CITIES), ...[...Object.values(REGIONS), ...Object.values(AMBIGUOUS)].flatMap((v) => v.split(" "))];
    expect(used.filter((c) => !known.has(c))).toEqual([]);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { industries, postCompanies } from "@/industries";
import { contrast, fallbackColor, mainColor, textOn, visibleOnWhite } from "@/post/colors";
import { layoutPost, type Rect } from "@/post/layout";
import { POST_H, POST_W } from "@/post/settings";
import { subtitleFor } from "@/post/text";
import { countOpenRoles } from "@/scrapers/counts";
import type { CompanyConfig } from "@/scrapers/types";

describe("layoutPost", () => {
  const area = (r: Rect) => r.w * r.h;
  const overlap = (a: Rect, b: Rect) =>
    Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const falling = (n: number) => Array.from({ length: n }, (_, i) => Math.round(660 / (i + 1) ** 0.7));

  it.each([
    ["1 company", [5]],
    ["2 companies", [9, 4]],
    ["10 companies", falling(10)],
    ["20 companies", falling(20)],
    ["30 companies", falling(30)],
    ["30 equal companies", Array(30).fill(7)],
    ["one very large company", [2600, ...Array(29).fill(3)]],
  ])("fills the post without overlaps: %s", (_, counts) => {
    const { title, tiles } = layoutPost(counts);
    const all = [title, ...tiles];
    expect(tiles).toHaveLength(counts.length);
    expect(all.reduce((s, r) => s + area(r), 0)).toBeCloseTo(POST_W * POST_H, 0);
    for (const r of all) {
      expect(Math.min(r.x, r.y)).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(POST_W + 0.01);
      expect(r.y + r.h).toBeLessThanOrEqual(POST_H + 0.01);
    }
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBeLessThan(0.01)));
    expect(Math.min(...tiles.map((t) => Math.min(t.w, t.h)))).toBeGreaterThan(70);
  });

  it("makes areas proportional to the counts", () => {
    const { tiles } = layoutPost([400, 200, 100, 100]);
    expect(area(tiles[0]) / area(tiles[1])).toBeCloseTo(2);
    expect(area(tiles[0]) / area(tiles[3])).toBeCloseTo(4);
  });
});

describe("colors", () => {
  it("picks readable text", () => {
    expect(textOn("#f0b90b")).toBe("#0b0b0c");
    expect(textOn("#0052ff")).toBe("#ffffff");
    for (const { id } of postCompanies.values()) expect(contrast(fallbackColor(id), textOn(fallbackColor(id)))).toBeGreaterThan(4.5);
  });

  it("darkens only colors that are too pale for a line on white", () => {
    expect(visibleOnWhite("#1f6bff")).toBe("#1f6bff");
    for (const pale of ["#ffffff", "#e8f222", "#9fe870"]) expect(contrast(visibleOnWhite(pale), "#ffffff")).toBeGreaterThanOrEqual(1.7);
  });

  it("finds dark colors, but not in near-black icons", () => {
    const solid = (r: number, g: number, b: number) => new Uint8ClampedArray(Array.from({ length: 50 }, () => [r, g, b, 255]).flat());
    expect(mainColor(solid(28, 74, 38))).toBe("#1c4a26");
    expect(mainColor(solid(20, 20, 24))).toBeNull();
  });

  it("finds the main color of an icon and ignores black, white and clear pixels", () => {
    const px = (n: number, ...rgba: number[]) => Array.from({ length: n }, () => rgba).flat();
    expect(mainColor(new Uint8ClampedArray([...px(60, 255, 255, 255, 255), ...px(30, 99, 91, 255, 255), ...px(50, 255, 0, 0, 0)]))).toBe("#635bff");
    expect(mainColor(new Uint8ClampedArray([...px(60, 255, 255, 255, 255), ...px(60, 0, 0, 0, 255)]))).toBeNull();
  });
});

describe("subtitleFor", () => {
  const all = [{ id: "a", count: 9 }, { id: "b", count: 5 }, { id: "c", count: 5 }, { id: "d", count: 1 }];
  it("says Top N only when it is true", () => {
    expect(subtitleFor(all, new Set(["a", "b"]))).toBe("Top 2 by open roles");
    expect(subtitleFor(all, new Set(["a", "c"]))).toBe("Top 2 by open roles"); // b and c are tied
    expect(subtitleFor(all, new Set(["a", "d"]))).toBe("2 companies by open roles");
    expect(subtitleFor(all, new Set(["a"]))).toBe("1 company by open roles");
  });
});

describe("countOpenRoles", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps going when a board fails and uses the SmartRecruiters total", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.includes("broken")) return new Response("", { status: 500 });
      if (url.includes("smartrecruiters")) return Response.json({ totalFound: 2400, content: [] });
      return Response.json({ jobs: [{ id: 1, title: "A" }, { id: 2, title: "B" }] });
    });
    const company = (id: string, ats: CompanyConfig["ats"]): CompanyConfig => ({ id, name: id, careersUrl: "https://x", ats, slug: id });
    expect(await countOpenRoles([company("broken", "greenhouse"), company("ok", "greenhouse"), company("big", "smartrecruiters")])).toEqual([
      { companyId: "broken", count: null },
      { companyId: "ok", count: 2 },
      { companyId: "big", count: 2400 },
    ]);
  });
});

describe("industries", () => {
  it("has enough companies, each with a website and a tag", () => {
    for (const { companies } of industries) {
      expect(companies.length).toBeGreaterThanOrEqual(30);
      for (const c of companies) {
        expect(c.domain, c.id).toMatch(/^[a-z0-9.-]+\.[a-z]+$/);
        expect(c.tag, c.id).toBeTruthy();
      }
    }
  });

  it("has unique ids and job boards across all industries", () => {
    const all = industries.flatMap((i) => i.companies);
    const twice = (keys: string[]) => keys.filter((k, i) => keys.indexOf(k) !== i);
    expect(twice(all.map((c) => c.id))).toEqual([]);
    expect(twice(all.map((c) => `${c.ats}:${c.slug?.toLowerCase()}`))).toEqual([]);
  });
});

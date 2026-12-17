import { describe, expect, it } from "vitest";
import { contrast } from "@/post/colors";
import { highlightFill } from "@/post/static/draw";
import { BINDER_CLIP, fitCustom, fitLines, FOLDER, iconBox, overlaps, PAPER_CLIP, TAPE, type TitleFit } from "@/post/static/layout";
import { DEFAULT_COLOR, handleOn, highlightLines, LAYOUTS, markOn, parseHex, PRESET_COLORS, shuffleLayout, TITLES, type IconLayout, type IconName } from "@/post/static/options";

/** Close to Antonio Bold at scale 1. */
const measure = (t: string) => t.length * 38;
const boxes = (icons: IconLayout) => (Object.keys(icons) as IconName[]).map((n) => iconBox(n, icons[n]));

function expectTidy(fit: TitleFit) {
  const all = boxes(fit.icons);
  for (const box of all) {
    expect(box.x).toBeGreaterThanOrEqual(FOLDER.x);
    expect(box.x + box.w).toBeLessThanOrEqual(FOLDER.x + FOLDER.w);
    expect(box.y).toBeGreaterThanOrEqual(FOLDER.y);
    expect(box.y + box.h).toBeLessThanOrEqual(FOLDER.y + FOLDER.h);
    for (const thing of [PAPER_CLIP, BINDER_CLIP, TAPE]) expect(overlaps(box, thing)).toBe(false);
    for (const l of fit.lines) {
      const line = { x: fit.center - l.width / 2, y: l.baseline - 75 * fit.scale, w: l.width, h: 88 * fit.scale };
      expect(overlaps(box, line)).toBe(false);
    }
  }
  expect(overlaps(all[0], all[1]) || overlaps(all[0], all[2]) || overlaps(all[1], all[2])).toBe(false);
}

describe("static post", () => {
  it("pairs each background with its @rolelog color", () => {
    expect(Object.fromEntries(PRESET_COLORS.map((p) => [p.color, handleOn(p.color)]))).toEqual({
      "#0F553F": "#BDE7DB",
      "#540604": "#DA6E26",
      "#EE4200": "#FEF8E0",
      "#0164D1": "#FFFFFF",
    });
  });

  it("keeps the title readable on every highlight", () => {
    for (const color of [...PRESET_COLORS.map((p) => p.color), "#000000", "#FFFFFF", "#FFD028"])
      expect(contrast(highlightFill(color), "#2f2e2c")).toBeGreaterThanOrEqual(5);
  });

  it("starts with orange, and reads typed color codes", () => {
    expect(DEFAULT_COLOR).toBe("#EE4200");
    expect(["ee4200", "#Ee4200", " #e40 ", "#ee42", "red", ""].map(parseHex)).toEqual(["#EE4200", "#EE4200", "#EE4400", null, null, null]);
  });

  it("keeps @rolelog readable on a custom background", () => {
    for (const color of ["#FFFFFF", "#FFD028", "#000000", "#808080", "#C9B6F7"]) expect(contrast(markOn(color), color)).toBeGreaterThanOrEqual(2.5);
  });

  it("highlights the first line and the third, or the last one of a short title", () => {
    expect([1, 2, 3, 4, 6].map(highlightLines)).toEqual([
      { first: 0, second: null },
      { first: 0, second: 1 },
      { first: 0, second: 2 },
      { first: 0, second: 2 },
      { first: 0, second: 2 },
    ]);
  });

  it("has 5 layouts, and shuffle always picks another one", () => {
    expect(LAYOUTS).toHaveLength(5);
    for (let current = 0; current < 5; current++) {
      const seen = new Set([0, 0.2, 0.3, 0.5, 0.8, 0.999].map((r) => shuffleLayout(current, () => r)));
      expect(seen.size).toBe(4);
      expect(seen.has(current)).toBe(false);
    }
  });

  it.each(LAYOUTS.map((l, i) => [i + 1, l] as const))("layout %i: icons stay on the folder and clear of everything", (_, layout) => {
    for (const title of TITLES) {
      const fit = fitLines(title, layout, measure);
      expectTidy(fit);
      expect(fit.scale).toBeGreaterThan(0.9);
    }
    for (const text of ["Hi", "We are hiring", "One\nTwo\nThree\nFour\nFive\nSix", "Supercalifragilisticexpialidocious", "Remote jobs at companies that answer every single applicant"])
      expectTidy(fitCustom(text, layout, measure)!);
  });

  it("breaks custom text only at Enter if there is one, and ignores empty text", () => {
    const lines = (t: string) => fitCustom(t, LAYOUTS[0], measure)?.lines.map((l) => l.text);
    expect(lines("Jobs  for\n\nyou today ")).toEqual(["Jobs for", "you today"]);
    expect(lines("Remote jobs this week")!.length).toBeGreaterThan(1);
    expect(lines(" \n ")).toBeUndefined();
  });
});

import { ICON_SIZE, type IconLayout, type IconName, type IconPlace } from "./options";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Front of the folder, with a little margin. */
export const FOLDER: Box = { x: 193, y: 208, w: 494, h: 680 };
export const PAPER_CLIP: Box = { x: 220, y: 185, w: 65, h: 118 };
export const BINDER_CLIP: Box = { x: 652, y: 500, w: 124, h: 110 };
export const TAPE: Box = { x: 331, y: 750, w: 254, h: 84 };

/** Part of the folder for the title. */
const TITLE = { center: 443, top: 322, bottom: 709 };
/** Measures at scale 1, taken from the reference. */
export const CAP_HEIGHT = 75;
const LINE_STEP = 99;
const DESCENT = 13;
/** From the text to the outside of its highlight. */
const SIDE = 13;
const MAX_SCALE = 1.45;
/** Smallest space between an icon and the title. */
const GAP = 5;

export const overlaps = (a: Box, b: Box, gap = 0) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

export function iconBox(name: IconName, place: IconPlace): Box {
  const { w, h } = ICON_SIZE[name];
  return { x: place.x - w / 2, y: place.y - h / 2, w, h };
}

export interface TitleLine {
  text: string;
  width: number;
  baseline: number;
}

export interface TitleFit {
  /** 1 = letters as large as in the reference. */
  scale: number;
  center: number;
  lines: TitleLine[];
  icons: IconLayout;
}

function boxOf(line: TitleLine, scale: number): Box {
  return {
    x: TITLE.center - line.width / 2 - SIDE,
    y: line.baseline - CAP_HEIGHT * scale,
    w: line.width + SIDE * 2,
    h: (CAP_HEIGHT + DESCENT) * scale,
  };
}

/** How far an icon may move from its place in the layout. */
const REACH = 160;
/** Moves to try, nearest first. */
const MOVES = Array.from({ length: 41 * 41 }, (_, i) => ({ x: ((i % 41) - 20) * 8, y: (Math.floor(i / 41) - 20) * 8 }))
  .map((m) => ({ ...m, far: Math.hypot(m.x, m.y) }))
  .filter((m) => m.far <= REACH)
  .sort((a, b) => a.far - b.far);

const inside = (a: Box, b: Box) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;

/** Move icons that are in the way to the nearest free spot. Null if one has none. */
function placeIcons(icons: IconLayout, title: Box[]): IconLayout | null {
  const placed = { ...icons };
  const taken = [...title, PAPER_CLIP, BINDER_CLIP, TAPE];
  for (const name of Object.keys(icons) as IconName[]) {
    const at = (m: { x: number; y: number }) => ({ ...icons[name], x: icons[name].x + m.x, y: icons[name].y + m.y });
    const move = MOVES.find((m) => {
      const box = iconBox(name, at(m));
      return inside(box, FOLDER) && !taken.some((t) => overlaps(box, t, GAP));
    });
    if (!move) return null;
    placed[name] = at(move);
    taken.push(iconBox(name, placed[name]));
  }
  return placed;
}

/** Largest title that fits on the folder. Icons make room for it. `measure` gives the text width at scale 1. */
export function fitLines(texts: string[], layout: IconLayout, measure: (text: string) => number): TitleFit {
  const widths = texts.map(measure);
  const widest = Math.max(...widths);
  const n = texts.length;
  const blockHeight = CAP_HEIGHT + (n - 1) * LINE_STEP + DESCENT;
  const attempt = (scale: number) => {
    const top = (TITLE.top + TITLE.bottom - blockHeight * scale) / 2;
    const lines = texts.map((text, i) => ({
      text,
      width: widths[i] * scale,
      baseline: top + (CAP_HEIGHT + i * LINE_STEP) * scale,
    }));
    return { scale, center: TITLE.center, lines };
  };
  const roomy = (FOLDER.w - SIDE * 2 - 10) / widest;
  let scale = Math.min(MAX_SCALE, (TITLE.bottom - TITLE.top) / blockHeight, roomy);
  for (; scale > 0.1; scale *= 0.985) {
    const fit = attempt(scale);
    const boxes = fit.lines.map((l) => boxOf(l, scale));
    if (boxes.some((b) => b.x < FOLDER.x || b.x + b.w > FOLDER.x + FOLDER.w || overlaps(b, BINDER_CLIP, GAP))) continue;
    const icons = placeIcons(layout, boxes);
    if (icons) return { ...fit, icons };
  }
  return { ...attempt(scale), icons: layout };
}

/** Words on at most `count` lines, with the longest line as short as possible. */
function balance(words: string[], count: number, measure: (text: string) => number): string[] {
  const breakAt = (max: number) => {
    const lines: string[] = [];
    for (const word of words) {
      const joined = `${lines.at(-1)} ${word}`;
      if (lines.length && measure(joined) <= max) lines[lines.length - 1] = joined;
      else lines.push(word);
    }
    return lines;
  };
  const widths = words
    .flatMap((_, i) => words.slice(i).map((__, n) => measure(words.slice(i, i + n + 1).join(" "))))
    .sort((a, b) => a - b);
  const longestWord = Math.max(...words.map(measure));
  return breakAt(widths.find((w) => w >= longestWord && breakAt(w).length <= count)!);
}

/** Your own text: Enter starts a new line. Without it, the break that gives the largest text wins. */
export function fitCustom(text: string, layout: IconLayout, measure: (text: string) => number): TitleFit | null {
  const typed = text
    .split("\n")
    .map((l) => l.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  if (!typed.length) return null;
  if (typed.length > 1) return fitLines(typed, layout, measure);
  const words = typed[0].split(" ");
  return Array.from({ length: Math.min(words.length, 6) }, (_, i) => fitLines(balance(words, i + 1, measure), layout, measure)).reduce((a, b) =>
    b.scale > a.scale ? b : a,
  );
}

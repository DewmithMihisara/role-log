import { contrast, INK, WHITE } from "../colors";

/** Everything here uses the units of the folder picture: 896 x 1120. */
export const SHEET = { w: 896, h: 1120 };

/** Ready-made colors, with the color of "@rolelog" when used as background. */
export const PRESET_COLORS = [
  { name: "Orange", color: "#EE4200", handle: "#FEF8E0" },
  { name: "Green", color: "#0F553F", handle: "#BDE7DB" },
  { name: "Dark red", color: "#540604", handle: "#DA6E26" },
  { name: "Blue", color: "#0164D1", handle: "#FFFFFF" },
];

export const DEFAULT_COLOR = "#EE4200";

/** White, or black on colors too light for white. */
export const markOn = (color: string) => (contrast(color, WHITE) >= 2.5 ? WHITE : INK);

export const handleOn = (background: string) => PRESET_COLORS.find((p) => p.color === background)?.handle ?? markOn(background);

/** "ee4200", "#ee4200" or "#e40" as "#EE4200". Null if it isn't a color. */
export function parseHex(text: string): string | null {
  const hex = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(text.trim())?.[1];
  if (!hex) return null;
  return `#${hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex}`.toUpperCase();
}

/** Ready-made titles, one entry per line. */
export const TITLES: string[][] = [
  ["Companies", "You", "Should", "Apply To"],
  ["Companies", "Opening", "New", "Positions"],
  ["These", "Startups", "Are", "Hiring"],
  ["Who’s", "Hiring?", "Here’s", "Your List"],
];

export const TITLE_MAX = 60;
export const TAPE_TEXT = "Read the caption";
export const TAPE_MAX = 30;

export type IconName = "arrow" | "folder" | "bookmark";

/** Room each icon needs, also when it is turned a little. */
export const ICON_SIZE: Record<IconName, { w: number; h: number }> = {
  arrow: { w: 64, h: 68 },
  folder: { w: 92, h: 66 },
  bookmark: { w: 54, h: 62 },
};

export interface IconPlace {
  /** Center. */
  x: number;
  y: number;
  /** Extra turn in degrees. */
  turn?: number;
  /** Mirrored, so the arrow points left. */
  flip?: boolean;
}

export type IconLayout = Record<IconName, IconPlace>;

export const LAYOUTS: IconLayout[] = [
  // As in the reference
  { arrow: { x: 293, y: 469 }, folder: { x: 579, y: 452 }, bookmark: { x: 284, y: 669 } },
  { arrow: { x: 284, y: 566 }, folder: { x: 610, y: 262, turn: 8 }, bookmark: { x: 640, y: 800, turn: -8 } },
  { arrow: { x: 612, y: 455, flip: true }, folder: { x: 258, y: 790, turn: -6 }, bookmark: { x: 420, y: 260, turn: -12 } },
  { arrow: { x: 600, y: 262, flip: true, turn: -6 }, folder: { x: 636, y: 770, turn: 10 }, bookmark: { x: 284, y: 466, turn: -6 } },
  { arrow: { x: 250, y: 735, turn: 6 }, folder: { x: 292, y: 560, turn: -8 }, bookmark: { x: 628, y: 264, turn: 6 } },
];

/** A random layout, but never the current one. */
export function shuffleLayout(current: number, random = Math.random): number {
  const next = Math.floor(random() * (LAYOUTS.length - 1));
  return next >= current ? next + 1 : next;
}

/** Lines that get the first (purple) and the second (chosen color) highlight. */
export function highlightLines(count: number): { first: number; second: number | null } {
  return { first: 0, second: count > 1 ? Math.min(2, count - 1) : null };
}

export const INK = "#0b0b0c";
export const WHITE = "#ffffff";

/** For companies without an icon, or with a black and white one. */
const PALETTE = [
  "#101828", "#6d4aff", "#c9b6f7", "#0f3d36", "#e8f222", "#ff5a1f", "#bcd7f5",
  "#12a66a", "#2b2b30", "#f7c9d9", "#1f6bff", "#ffd028", "#7a1f3d", "#9be870",
];

const parse = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb: number[]) =>
  `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;

/** The same company always gets the same color. */
export function fallbackColor(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/** Most common color in RGBA pixels, or null if the image is basically black, white or gray. */
export function mainColor(pixels: Uint8ClampedArray): string | null {
  return (
    commonColor(pixels, (max, range) => max >= 50 && range >= 50) ??
    // Dark logos, such as navy or forest green
    commonColor(pixels, (max, range) => range >= 20 && range / max >= 0.4)
  );
}

/** `counts` decides by the largest channel, and its distance to the smallest, if a pixel is a color. */
function commonColor(pixels: Uint8ClampedArray, counts: (max: number, range: number) => boolean): string | null {
  const buckets = new Map<number, { n: number; sum: number[] }>();
  let opaque = 0;
  let colored = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b, a] = pixels.subarray(i, i + 4);
    if (a < 200) continue;
    opaque++;
    const max = Math.max(r, g, b);
    if (!counts(max, max - Math.min(r, g, b))) continue;
    colored++;
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bucket = buckets.get(key) ?? { n: 0, sum: [0, 0, 0] };
    bucket.n++;
    [r, g, b].forEach((v, j) => (bucket.sum[j] += v));
    buckets.set(key, bucket);
  }
  const top = [...buckets.values()].sort((a, b) => b.n - a.n)[0];
  // All shades together, so a gradient counts as well.
  return top && colored / opaque > 0.06 ? toHex(top.sum.map((v) => v / top.n)) : null;
}

function luminance(hex: string): number {
  const [r, g, b] = parse(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (light + 0.05) / (dark + 0.05);
}

/** Black or white, whichever is easier to read on this color. */
export const textOn = (bg: string) => (contrast(bg, WHITE) >= contrast(bg, INK) ? WHITE : INK);

/** The same color, darkened only if it is too pale for a thin line on white. */
export function visibleOnWhite(hex: string): string {
  let color = hex;
  while (contrast(color, WHITE) < 1.7) color = toHex(parse(color).map((v) => v * 0.96));
  return color;
}

/** `share` of the first color in the second one, 0 to 1. */
export function mix(a: string, b: string, share: number): string {
  const q = parse(b);
  return toHex(parse(a).map((v, i) => v * share + q[i] * (1 - share)));
}

/** Too alike to tell two neighbouring tiles apart. */
export function alike(a: string, b: string): boolean {
  const q = parse(b);
  return Math.hypot(...parse(a).map((v, i) => v - q[i])) < 36;
}

/** A clearly different shade of the same color: darker, or lighter if it is already dark. */
export function shade(hex: string): string {
  const dark = luminance(hex) < 0.05;
  return toHex(parse(hex).map((v) => (dark ? v + 34 : v * 0.78)));
}

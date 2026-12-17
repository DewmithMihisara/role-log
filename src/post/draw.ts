import { alike, INK, shade, textOn, WHITE } from "./colors";
import { layoutPost, type Rect } from "./layout";
import { POST_H, POST_W } from "./settings";

export interface PostIcon {
  image: CanvasImageSource;
  /** A logo on a see-through background: it gets a white plate to stay visible on any color. */
  transparent: boolean;
}

export interface PostTile {
  name: string;
  tag: string;
  count: number;
  color: string;
  icon: PostIcon | null;
}

export interface PostContent {
  headline: string;
  /** Small lines at the bottom of the headline tile. */
  lines: { text: string; strong: boolean }[];
  /** Sorted by count, largest first. */
  tiles: PostTile[];
}

/** Letter spacing as a share of the font size. */
const TIGHT = { headline: -0.045, number: -0.05, name: -0.035, normal: -0.015 };

/** Draw the whole post on the canvas. Preview and download both use this. */
export function drawPost(canvas: HTMLCanvasElement, content: PostContent, font: string, scale: number) {
  canvas.width = POST_W * scale;
  canvas.height = POST_H * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = "high";
  const pen = new Pen(ctx, font);

  const { title, tiles } = layoutPost(content.tiles.map((t) => t.count));
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, POST_W, POST_H);
  drawTitle(pen, title, content);

  // Change the shade where two tiles that touch would look like one.
  const placed: { rect: Rect; color: string }[] = [{ rect: title, color: INK }];
  content.tiles.forEach((tile, i) => {
    const rect = tiles[i];
    let color = tile.color;
    for (let n = 0; n < 4 && placed.some((p) => touches(p.rect, rect) && alike(p.color, color)); n++) color = shade(color);
    placed.push({ rect, color });
    drawTile(pen, rect, { ...tile, color }, i + 1);
  });
}

/** Canvas text with weight, size and letter spacing in one call. */
class Pen {
  constructor(
    readonly ctx: CanvasRenderingContext2D,
    private family: string,
  ) {}

  private set(weight: number, size: number, tight: number) {
    this.ctx.font = `${weight} ${size}px ${this.family}`;
    this.ctx.letterSpacing = `${size * tight}px`;
  }

  width(text: string, weight: number, size: number, tight = TIGHT.normal) {
    this.set(weight, size, tight);
    return this.ctx.measureText(text).width;
  }

  /** Largest size up to `max` at which the text is at most `maxWidth` wide. */
  fit(text: string, weight: number, max: number, maxWidth: number) {
    const w = this.width(text, weight, max);
    return w <= maxWidth ? max : (max * maxWidth) / w;
  }

  text(text: string, x: number, y: number, weight: number, size: number, color: string, opts: { alpha?: number; tight?: number; right?: boolean } = {}) {
    this.set(weight, size, opts.tight ?? TIGHT.normal);
    this.ctx.fillStyle = color;
    this.ctx.globalAlpha = opts.alpha ?? 1;
    this.ctx.textAlign = opts.right ? "right" : "left";
    this.ctx.fillText(text, x, y);
    this.ctx.globalAlpha = 1;
  }

  /** Split into lines at spaces. */
  wrap(text: string, weight: number, size: number, maxWidth: number, tight: number): string[] {
    const lines: string[] = [];
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const joined = `${lines.at(-1)} ${word}`;
      if (lines.length && this.width(joined, weight, size, tight) <= maxWidth) lines[lines.length - 1] = joined;
      else lines.push(word);
    }
    return lines;
  }
}

function drawTitle(pen: Pen, r: Rect, { headline, lines }: PostContent) {
  const pad = 20;
  const maxW = r.w - pad * 2;
  const small = 17.5;
  const lineH = small * 1.42;
  const room = r.h - pad * 2 - lines.length * lineH - 14;

  // Largest headline that fits both ways.
  let size = 62;
  let wrapped: string[] = [];
  for (; size > 14; size--) {
    wrapped = pen.wrap(headline, 600, size, maxW, TIGHT.headline);
    if (wrapped.length * size <= room && wrapped.every((l) => pen.width(l, 600, size, TIGHT.headline) <= maxW)) break;
  }
  wrapped.forEach((l, i) => pen.text(l, pad, pad + size * 0.8 + i * size, 600, size, WHITE, { tight: TIGHT.headline }));

  lines.forEach((l, i) => {
    const weight = l.strong ? 600 : 400;
    const y = r.h - pad - 3 - (lines.length - 1 - i) * lineH;
    pen.text(l.text, pad, y, weight, pen.fit(l.text, weight, small, maxW), WHITE, { alpha: l.strong ? 1 : 0.66 });
  });
}

function drawTile(pen: Pen, r: Rect, tile: PostTile, rank: number) {
  const { ctx } = pen;
  ctx.fillStyle = tile.color;
  // Half a pixel extra hides hairlines between tiles.
  ctx.fillRect(r.x, r.y, r.w + 0.5, r.h + 0.5);

  const ink = textOn(tile.color);
  // Everything scales with the tile: k = 1 for a 200 x 200 one.
  const k = Math.min(Math.sqrt(r.w * r.h) / 200, r.h / 130, r.w / 110);
  const pad = Math.max(9, Math.min(13 * k, 26));
  const left = r.x + pad;
  const right = r.x + r.w - pad;
  const inner = right - left;

  // Count + "roles", at the bottom
  const label = rank === 1 ? "open roles" : tile.count === 1 ? "role" : "roles";
  const count = tile.count.toLocaleString("en-US");
  const gap = 5 * Math.min(k, 2);
  const labelSize = (number: number) => Math.max(number * 0.38, 11);
  const countW = (number: number) => pen.width(count, 600, number, TIGHT.number) + gap;
  let number = Math.min(66 * k, r.h * 0.42);
  while (number > 12 && countW(number) + pen.width(label, 500, labelSize(number)) > inner) number -= 0.5;
  // The comma of "2,625" hangs below the line and needs room.
  const hang = count.includes(",") ? Math.max(0, number * 0.27 - pad) : 0;
  const base = r.y + r.h - pad - hang;
  pen.text(count, left - number * 0.03, base, 600, number, ink, { tight: TIGHT.number });
  pen.text(label, left + countW(number), base, 500, labelSize(number), ink);

  // What it does + rank, above the count
  const small = Math.max(10.5, Math.min(14 * k, 22));
  const smallY = base - number * 0.73 - small * 0.6;
  const rankText = `#${rank}`;
  const tagW = inner - pen.width(rankText, 400, small) - 6;
  pen.text(rankText, right, smallY, 400, small, ink, { alpha: 0.6, right: true });
  pen.text(tile.tag, left, smallY, 500, pen.fit(tile.tag, 500, small, tagW), ink);

  // Icon + name, at the top
  const top = r.y + pad;
  const free = smallY - small - top;
  const iconH = 1.12;
  const textX = tile.icon ? iconH + 0.3 : 0;
  const nameMax = Math.max(12, Math.min(30 * k, 62, free * 0.8));
  const nameSize = (lines: string[]) => {
    let size = lines.length > 1 ? Math.min(nameMax, free / 2.1) : nameMax;
    while (size > 6 && size * textX + Math.max(...lines.map((l) => pen.width(l, 700, size, TIGHT.name))) > inner) size -= 0.5;
    return size;
  };
  // Long names go on two lines where that makes them clearly larger.
  let lines = [tile.name];
  let name = nameSize(lines);
  const words = tile.name.split(" ");
  for (let i = 1; i < words.length && name < nameMax * 0.75; i++) {
    const split = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    if (nameSize(split) > name * 1.2) {
      lines = split;
      name = nameSize(split);
    }
  }
  if (tile.icon) drawIcon(ctx, tile.icon, left, top, name * iconH);
  lines.forEach((l, i) => pen.text(l, left + name * textX, top + name * (iconH / 2 + 0.355 + i * 1.02), 700, name, ink, { tight: TIGHT.name }));
}

function drawIcon(ctx: CanvasRenderingContext2D, icon: PostIcon, x: number, y: number, size: number) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, size * 0.22);
  if (icon.transparent) {
    ctx.fillStyle = WHITE;
    ctx.fill();
  }
  ctx.clip();
  const inset = icon.transparent ? size * 0.12 : 0;
  ctx.drawImage(icon.image, x + inset, y + inset, size - inset * 2, size - inset * 2);
  ctx.restore();
}

function touches(a: Rect, b: Rect): boolean {
  return a.x <= b.x + b.w + 1 && b.x <= a.x + a.w + 1 && a.y <= b.y + b.h + 1 && b.y <= a.y + a.h + 1;
}

import { alike, INK, shade, textOn, WHITE } from "../colors";
import type { PostContent, PostTile } from "../draw";
import { layoutPost, type Rect } from "../layout";
import { drawIcon, Pen, TIGHT } from "../pen";
import { POST_H, POST_W } from "../settings";

/** Colored tiles, each as large as its share of the open roles. */
export function drawTiles(ctx: CanvasRenderingContext2D, content: PostContent, font: string) {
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

function drawTitle(pen: Pen, r: Rect, { headline, subtitle, date, source, footer }: PostContent) {
  const lines = [
    { text: subtitle, strong: false },
    { text: date, strong: true },
    { text: source, strong: false },
    { text: footer, strong: true },
  ].filter((l) => l.text.trim());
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

function touches(a: Rect, b: Rect): boolean {
  return a.x <= b.x + b.w + 1 && b.x <= a.x + a.w + 1 && a.y <= b.y + b.h + 1 && b.y <= a.y + a.h + 1;
}

import { contrast, mix, visibleOnWhite, WHITE } from "../colors";
import type { PostContent, PostFonts, PostTile } from "../draw";
import { drawIcon, drawMark, Pen } from "../pen";
import { POST_H, POST_W } from "../settings";

const INK = "#14171f";
const SOFT = "#4a5568";
const SLATE = "#64748b";
const LINE = "#d9dfe8";
const PAPER = "#f8f9fb";

const PAD = 60;
const WIDTH = POST_W - PAD * 2;
/** This many companies get a large card. */
const LARGE = 6;
const LARGE_GAP = 22;

interface Pens {
  sans: Pen;
  serif: Pen;
}

/** Report with cards: the top companies large and tinted in their own color, the rest small below. */
export function drawCards(ctx: CanvasRenderingContext2D, content: PostContent, fonts: PostFonts) {
  const pens = { sans: new Pen(ctx, fonts.cardSans), serif: new Pen(ctx, fonts.cardSerif) };
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, POST_W, POST_H);
  const top = drawHeader(pens, content) + 34;
  const bottom = drawFooter(pens, content) - 28;

  const large = content.tiles.slice(0, LARGE);
  const small = content.tiles.slice(LARGE);
  const columns = small.length > 4 ? 3 : 2;
  const largeRows = Math.ceil(large.length / 2);
  const smallRows = Math.ceil(small.length / columns);

  // Small cards need the room more when there are many.
  const many = smallRows > 5;
  const ratio = many ? 1.6 : 2;
  const smallGap = many ? 14 : columns === 2 ? LARGE_GAP : 18;
  // Large cards are `ratio` times as high as small ones; together they fill the page.
  const gaps = Math.max(0, largeRows - 1) * LARGE_GAP + (smallRows ? LARGE_GAP + 6 + (smallRows - 1) * smallGap : 0);
  const unit = Math.min((bottom - top - gaps) / (largeRows * ratio + smallRows), 115);
  const largeH = unit * ratio;

  const place = (i: number, perRow: number, gap: number) => {
    const w = (WIDTH - gap * (perRow - 1)) / perRow;
    return { x: PAD + (i % perRow) * (w + gap), row: Math.floor(i / perRow), w };
  };
  large.forEach((tile, i) => {
    const { x, row, w } = place(i, 2, LARGE_GAP);
    drawLarge(pens, tile, i + 1, x, top + row * (largeH + LARGE_GAP), w, largeH);
  });
  const smallTop = top + largeRows * (largeH + LARGE_GAP) + 6;
  small.forEach((tile, i) => {
    const { x, row, w } = place(i, columns, smallGap);
    drawSmall(pens, tile, LARGE + i + 1, x, smallTop + row * (unit + smallGap), w, unit);
  });
}

/** Returns where the header ends. */
function drawHeader({ sans, serif }: Pens, content: PostContent): number {
  const { ctx } = sans;
  const right = POST_W - PAD;
  const markW = content.logo ? drawMark(ctx, content.logo, PAD, 60, 42) + 14 : 0;
  sans.text("RoleLog", PAD + markW, 86, 600, 35, INK, { tight: -0.03 });
  sans.text("DATA & INSIGHTS", PAD + markW + 1, 106, 500, 12, SLATE, { tight: 0.08 });

  // Date, with "TOP 20" in a pill below it
  const top = /^top \d+/i.exec(content.subtitle)?.[0];
  sans.text(content.date.toUpperCase(), right, top ? 70 : 88, 500, 15, SLATE, { right: true, tight: 0.06 });
  if (top) {
    const label = `${top.toUpperCase()} REPORT`;
    const w = sans.width(label, 600, 13, 0.03) + 24;
    box(ctx, right - w, 81, w, 27, 13.5, WHITE, LINE);
    sans.text(label, right - w + 12, 99, 600, 13, INK, { tight: 0.03 });
  }
  rule(ctx, 134);

  let size = 78;
  while (size > 24 && serif.width(content.headline, 400, size, -0.01) > WIDTH) size--;
  const y = 134 + 34 + size * 0.72;
  serif.text(content.headline, PAD, y, 400, size, INK, { tight: -0.01 });
  const info = [content.subtitle, content.source].filter((t) => t.trim()).join("  •  ");
  sans.text(info, PAD, y + 44, 400, sans.fit(info, 400, 20, WIDTH), SOFT);
  rule(ctx, y + 72);
  return y + 72;
}

/** Returns where the footer starts. */
function drawFooter({ sans }: Pens, content: PostContent): number {
  const y = POST_H - 76;
  rule(sans.ctx, y);
  const size = 12.5;
  const total = `TOTAL OPEN ROLES: ${content.total}`;
  sans.text(total, POST_W - PAD, y + 30, 500, size, SLATE, { right: true, tight: 0.03 });
  const left = [content.footer, "Source: live company job boards"].filter((t) => t.trim()).join("  •  ").toUpperCase();
  const room = WIDTH - sans.width(total, 500, size, 0.03) - 24;
  sans.text(left, PAD, y + 30, 500, Math.min(size, (size * room) / sans.width(left, 500, size, 0.03)), SLATE, { tight: 0.03 });
  return y;
}

function drawLarge(pens: Pens, tile: PostTile, rank: number, x: number, y: number, w: number, h: number) {
  const { ctx } = pens.sans;
  const color = tile.icon?.color ? visibleOnWhite(tile.icon.color) : INK;
  box(ctx, x, y, w, h, 12, tile.icon?.color ? mix(color, WHITE, 0.08) : mix(SLATE, WHITE, 0.13), mix(color, LINE, 0.15));
  // Thick edge at the top, following the round corners
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, 6);
  ctx.restore();

  const badge = Math.min(h * 0.28, 38);
  box(ctx, x + 22, y - 6, badge, badge, 8, color);
  const label = String(rank).padStart(2, "0");
  const size = badge * 0.45;
  pens.sans.text(label, x + 22 + (badge - pens.sans.width(label, 600, size)) / 2, y - 6 + badge / 2 + size * 0.35, 600, size, contrast(color, WHITE) >= 2.8 ? WHITE : INK);

  drawCompany(pens, tile, "open roles", { x: x + 22, y: y + badge * 0.4, w: w - 44, h: h - badge * 0.4 }, Math.min(h * 0.4, 80));
}

function drawSmall(pens: Pens, tile: PostTile, rank: number, x: number, y: number, w: number, h: number) {
  const { ctx } = pens.sans;
  box(ctx, x, y, w, h, 10, WHITE, LINE);
  drawCompany(pens, tile, "roles", { x: x + 16, y: y + 3, w: w - 32, h: h - 3 }, Math.min(h * (h < 65 ? 0.6 : 0.52), 60));
  const label = `#${String(rank).padStart(2, "0")}`;
  box(ctx, x + 9, y - 9, pens.sans.width(label, 600, 11.5) + 12, 18, 5, SLATE);
  pens.sans.text(label, x + 15, y + 4, 600, 11.5, WHITE);
}

/** Icon, name with what it does, and the count on the right. Text sizes follow the icon. */
function drawCompany({ sans, serif }: Pens, tile: PostTile, unit: string, area: { x: number; y: number; w: number; h: number }, icon: number) {
  const { ctx } = sans;
  const middle = area.y + area.h / 2;
  const right = area.x + area.w;
  const iconY = middle - icon / 2;
  if (tile.icon) {
    drawIcon(ctx, tile.icon, area.x, iconY, icon);
  } else {
    const letter = tile.name.charAt(0).toUpperCase();
    sans.text(letter, area.x + (icon - sans.width(letter, 600, icon * 0.56)) / 2, middle + icon * 0.2, 600, icon * 0.56, INK);
  }
  // White icons need an edge.
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(area.x, iconY, icon, icon, icon * 0.22);
  ctx.stroke();

  const large = unit === "open roles";
  const number = Math.max(24, icon * (large ? 0.8 : 0.66));
  const label = Math.max(12, icon * (large ? 0.29 : 0.31));
  const unitText = tile.count === 1 ? unit.slice(0, -1) : unit;
  const count = tile.count.toLocaleString("en-US");
  // Both lines on the right and on the left share a baseline at the bottom.
  const lower = middle + icon * 0.42;
  const upper = lower - label * 1.35;
  serif.text(count, right, upper, 400, number, INK, { right: true, tight: 0 });
  sans.text(unitText, right, lower, 400, label, SOFT, { right: true });

  const textX = area.x + icon + (large ? 16 : 11);
  const room = right - textX - Math.max(serif.width(count, 400, number, 0), sans.width(unitText, 400, label)) - 12;
  sans.text(tile.name, textX, upper, 600, sans.fit(tile.name, 600, Math.max(15.5, icon * (large ? 0.46 : 0.42)), room), INK);
  sans.text(tile.tag, textX, lower, 400, sans.fit(tile.tag, 400, label, room), SOFT);
}

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number, fill: string, edge?: string) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (!edge) return;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.25;
  ctx.stroke();
}

function rule(ctx: CanvasRenderingContext2D, y: number) {
  ctx.fillStyle = LINE;
  ctx.fillRect(PAD, y, WIDTH, 1);
}

import { visibleOnWhite } from "../colors";
import type { PostContent, PostTile } from "../draw";
import { drawIcon, Pen, TIGHT } from "../pen";
import { POST_H, POST_W } from "../settings";

const BLACK = "#141414";
const PAPER = "#ffffff";
const GRAY = "#6f6f73";
const LINE = "#dedee2";

const PAD = 64;
const COLUMN_GAP = 56;
/** More companies than this go in two columns, so the text stays large enough on a phone. */
const ONE_COLUMN = 12;
/** Part of logo.png that has the mark, without its empty border. */
const MARK = { x: 186, y: 197, w: 582, h: 590 };

/** Black and white list with colored icons. The thick part of each line shows the count next to the largest one. */
export function drawRows(ctx: CanvasRenderingContext2D, content: PostContent, font: string) {
  const pen = new Pen(ctx, font);
  const right = POST_W - PAD;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, POST_W, POST_H);

  // Logo + name, date
  const markH = 44;
  const markW = (markH * MARK.w) / MARK.h;
  let brandX = PAD;
  if (content.logo) {
    ctx.drawImage(content.logo, MARK.x, MARK.y, MARK.w, MARK.h, PAD, PAD - 4, markW, markH);
    brandX += markW + 14;
  }
  const brandY = PAD + markH - 7;
  pen.text("RoleLog", brandX, brandY, 700, 40, BLACK, { tight: TIGHT.headline });
  pen.text(content.date, right, brandY, 500, 24, BLACK, { right: true });

  // Headline
  let size = 92;
  while (size > 24 && pen.width(content.headline, 700, size, TIGHT.headline) > right - PAD) size -= 1;
  const headY = PAD + markH + 46 + size * 0.75;
  pen.text(content.headline, PAD - size * 0.04, headY, 700, size, BLACK, { tight: TIGHT.headline });
  const subY = headY + 46;
  pen.text(content.subtitle, PAD, subY, 400, 26, GRAY);

  // Bottom line
  const footY = POST_H - PAD + 8;
  pen.text(content.source, PAD, footY, 400, 22, GRAY);
  // The name is already at the top.
  if (content.footer.trim().toLowerCase() !== "rolelog") pen.text(content.footer, right, footY, 600, 22, BLACK, { right: true });

  // Rows
  const { tiles } = content;
  const columns = tiles.length > ONE_COLUMN ? 2 : 1;
  const perColumn = Math.ceil(tiles.length / columns);
  const top = subY + 36;
  const rowH = Math.min((footY - 44 - top) / perColumn, 112);
  const colW = (right - PAD - COLUMN_GAP * (columns - 1)) / columns;
  ctx.fillStyle = BLACK;
  for (let c = 0; c < columns; c++) ctx.fillRect(PAD + c * (colW + COLUMN_GAP), top, colW, 3);
  tiles.forEach((tile, i) => {
    const x = PAD + Math.floor(i / perColumn) * (colW + COLUMN_GAP);
    drawRow(pen, tile, i + 1, tile.count / tiles[0].count, x, top + 3 + (i % perColumn) * rowH, colW, rowH, columns === 1);
  });
}

function drawRow(pen: Pen, tile: PostTile, rank: number, share: number, x: number, y: number, w: number, h: number, wide: boolean) {
  const { ctx } = pen;
  const middle = y + h / 2;
  const big = Math.min(h * 0.5, 44);
  const baseline = middle + big * 0.36;

  const small = Math.max(14, Math.min(big * 0.5, 20));
  pen.text(String(rank), x, middle + small * 0.36, 500, small, GRAY);
  const iconSize = Math.min(h * 0.6, 56);
  const iconX = x + (wide ? 48 : 34);
  const iconY = middle - iconSize / 2;
  if (tile.icon) {
    drawIcon(ctx, tile.icon, iconX, iconY, iconSize);
  } else {
    // No icon found: the first letter keeps the column complete.
    const letter = tile.name.charAt(0).toUpperCase();
    const size = iconSize * 0.56;
    pen.text(letter, iconX + (iconSize - pen.width(letter, 600, size)) / 2, middle + size * 0.36, 600, size, BLACK);
  }
  // White icons need an edge on white paper.
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(iconX, iconY, iconSize, iconSize, iconSize * 0.22);
  ctx.stroke();

  const count = tile.count.toLocaleString("en-US");
  pen.text(count, x + w, baseline, 600, big, BLACK, { right: true, tight: TIGHT.name });

  // Name, with what it does beside it (wide) or below it
  const nameX = iconX + iconSize + (wide ? 22 : 14);
  const room = x + w - pen.width(count, 600, big, TIGHT.name) - 16 - nameX;
  if (wide) {
    const name = pen.fit(tile.name, 600, big * 0.84, room);
    pen.text(tile.name, nameX, middle + name * 0.36, 600, name, BLACK);
    const tagX = nameX + pen.width(tile.name, 600, name) + 18;
    if (tagX + pen.width(tile.tag, 400, small) < nameX + room) pen.text(tile.tag, tagX, middle + name * 0.36, 400, small, GRAY);
  } else {
    const name = pen.fit(tile.name, 600, Math.min(h * 0.36, 30), room);
    const tag = pen.fit(tile.tag, 400, Math.max(14, Math.min(h * 0.23, 19)), room);
    const block = name * 0.73 + tag * 1.35;
    const nameY = middle - block / 2 + name * 0.73;
    pen.text(tile.name, nameX, nameY, 600, name, BLACK);
    pen.text(tile.tag, nameX, nameY + tag * 1.3, 400, tag, GRAY);
  }

  ctx.fillStyle = LINE;
  ctx.fillRect(x, y + h - 1, w, 1);
  // In the color of the icon, so the two belong together. Black for black and white icons.
  ctx.fillStyle = tile.icon?.color ? visibleOnWhite(tile.icon.color) : BLACK;
  ctx.fillRect(x, y + h - 4, w * share, 4);
}

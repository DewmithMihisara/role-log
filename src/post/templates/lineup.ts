import type { PostContent } from "../draw";
import { arrangeLineup } from "../lineupLayout";
import { Pen } from "../pen";
import { POST_H, POST_W } from "../settings";

/** Three flat inks, like a screen print. */
const PAPER = "#f9bcd2";
const GREEN = "#0c4632";
const RED = "#d4231a";

const PAD = 56;
const WEIGHT = 900;
/** Height of capital letters in this font, as a share of its size. */
const CAPS = 0.72;
/** Size of the number compared with the name before it. */
const COUNT = 0.66;
const COUNT_GAP = 0.12;
/** Height for the headline. */
const HEAD_ROOM = 402;

/** Festival poster: the companies are the acts, and the ones hiring most are the headliners. */
export function drawLineup(ctx: CanvasRenderingContext2D, content: PostContent, font: string) {
  const pen = new Pen(ctx, font);
  const width = POST_W - PAD * 2;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, POST_W, POST_H);
  drawSun(ctx, 872, 196, 146, 246);

  // Headline, printed over the sun
  // Red on red can't be read, so this line always stays below the sun.
  const infoY = 512;
  let size = 260;
  let lines: string[] = [];
  for (; size > 40; size -= 2) {
    lines = pen.wrap(content.headline.toUpperCase(), WEIGHT, size, 760, 0);
    if (size * CAPS + (lines.length - 1) * size * 0.82 <= HEAD_ROOM && lines.every((l) => pen.width(l, WEIGHT, size, 0) <= 760)) break;
  }
  const step = size * 0.82;
  const headTop = infoY - 56 - size * CAPS - (lines.length - 1) * step;
  lines.forEach((l, i) => pen.text(l, PAD - 3, headTop + size * CAPS + i * step, WEIGHT, size, GREEN, { tight: 0 }));

  const info = [content.subtitle, content.date, content.source].filter((t) => t.trim()).join("  /  ").toUpperCase();
  pen.text(info, PAD, infoY, WEIGHT, pen.fit(info, WEIGHT, 31, width), RED, { tight: 0.015 });

  // Bottom
  const footY = POST_H - 48;
  pen.text("NUMBERS = OPEN ROLES", PAD, footY, WEIGHT, 27, RED, { tight: 0.015 });
  pen.text(content.footer, POST_W - PAD, footY, WEIGHT, 34, GREEN, { right: true, tight: 0 });

  // The acts
  const acts = content.tiles.map((t) => ({ name: t.name.toUpperCase(), count: t.count.toLocaleString("en-US") }));
  const nameW = acts.map((a) => pen.width(a.name, WEIGHT, 100, 0) / 100);
  const countW = acts.map((a) => pen.width(a.count, WEIGHT, 100, 0) / 100);
  const top = infoY + 44;
  const bottom = footY - 27 - 40;
  const rows = arrangeLineup(
    acts.map((_, i) => nameW[i] + COUNT_GAP + countW[i] * COUNT),
    { width, height: bottom - top, caps: CAPS },
  );
  for (const row of rows) {
    const base = top + row.y + row.size * CAPS;
    let x = PAD;
    row.items.forEach((i, n) => {
      pen.text(acts[i].name, x, base, WEIGHT, row.size, GREEN, { tight: 0 });
      x += nameW[i] * row.size + COUNT_GAP * row.size;
      // Raised, so it lines up with the top of the letters.
      pen.text(acts[i].count, x, base - row.size * CAPS * (1 - COUNT), WEIGHT, row.size * COUNT, RED, { tight: 0 });
      x += countW[i] * COUNT * row.size;
      if (n < row.items.length - 1) x += row.gap;
    });
  }
}

/** A sun cut out of paper with scissors: no two rays are the same. */
function drawSun(ctx: CanvasRenderingContext2D, cx: number, cy: number, inner: number, outer: number) {
  const rays = 17;
  // Fixed "random" numbers, so the sun looks the same on every post.
  const uneven = (i: number) => Math.sin(i * 12.9898) * Math.cos(i * 4.1414);
  const point = (angle: number, r: number) => [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r] as const;
  const step = (Math.PI * 2) / rays;
  ctx.fillStyle = RED;
  ctx.beginPath();
  for (let i = 0; i < rays; i++) {
    const a = i * step + uneven(i + 1) * 0.07;
    ctx.lineTo(...point(a - step * 0.36, inner + uneven(i + 31) * 9));
    ctx.lineTo(...point(a + uneven(i + 7) * 0.06, outer + uneven(i + 53) * 34));
    ctx.lineTo(...point(a + step * 0.34, inner + uneven(i + 71) * 9));
  }
  ctx.fill();
}

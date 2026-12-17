import { contrast, mix, WHITE } from "../colors";
import { Pen } from "../pen";
import { EXPORT_SCALE, POST_H, POST_W } from "../settings";
import { CAP_HEIGHT, fitCustom, fitLines, TAPE, type TitleFit, type TitleLine } from "./layout";
import { handleOn, highlightLines, markOn, SHEET, type IconLayout, type IconPlace } from "./options";

const INK = "#2f2e2c";
const PAPER = "#eeebe6";
const PURPLE = "#6e5db8";
const TAPE_INK = "#6a5750";
/** Where the tape picture was cut from the reference. */
const TAPE_AT = { x: 325, y: 745 };

export interface StaticContent {
  background: string;
  /** Arrow and small folder. The bookmark is always purple. */
  iconColor: string;
  /** Second highlight. The first one is always purple. */
  highlight: string;
  /** Lines of a ready-made title, or your own text. */
  title: string[] | string;
  layout: IconLayout;
  tape: string;
}

export interface StaticImages {
  folder: CanvasImageSource;
  tape: CanvasImageSource;
}

export interface StaticFonts {
  title: string;
  text: string;
}

/** Highlight behind a title line: as strong as possible while the dark letters stay easy to read. */
export function highlightFill(color: string): string {
  for (let share = 0.62; share > 0.05; share -= 0.02) {
    const fill = mix(color, PAPER, share);
    if (contrast(fill, INK) >= 5) return fill;
  }
  return PAPER;
}

export function drawStatic(canvas: HTMLCanvasElement, content: StaticContent, images: StaticImages, fonts: StaticFonts) {
  canvas.width = POST_W * EXPORT_SCALE;
  canvas.height = POST_H * EXPORT_SCALE;
  const ctx = canvas.getContext("2d")!;
  // Everything below uses the units of the folder picture.
  ctx.scale(canvas.width / SHEET.w, canvas.height / SHEET.h);
  ctx.imageSmoothingQuality = "high";

  drawGrid(ctx, content.background);
  const text = new Pen(ctx, fonts.text);
  const handle = "@rolelog";
  text.text(handle, (SHEET.w - text.width(handle, 500, 37, 0)) / 2, 126, 500, 37, handleOn(content.background), { tight: 0 });
  ctx.drawImage(images.folder, 0, 0, SHEET.w, SHEET.h);

  const title = new Pen(ctx, fonts.title);
  // Font size at which capital letters are as high as in the reference.
  title.width("H", 700, 100, 0);
  const size = (CAP_HEIGHT * 100) / ctx.measureText("H").actualBoundingBoxAscent;
  // The last letter has no letter spacing after it.
  const measure = (t: string) => title.width(t, 700, size, TITLE_TIGHT) - size * TITLE_TIGHT;
  const fit = typeof content.title === "string" ? fitCustom(content.title, content.layout, measure) : fitLines(content.title, content.layout, measure);
  if (fit) drawTitle(title, fit, size, content.highlight);

  const icons = fit?.icons ?? content.layout;
  at(ctx, icons.arrow, 0, () => drawArrow(ctx, content.iconColor));
  at(ctx, icons.folder, 0, () => drawFolder(ctx, content.iconColor));
  at(ctx, icons.bookmark, 25, () => drawBookmark(ctx));

  if (content.tape.trim()) drawTape(text, images.tape, content.tape.trim());
}

const TITLE_TIGHT = -0.05;

function drawGrid(ctx: CanvasRenderingContext2D, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, SHEET.w, SHEET.h);
  ctx.fillStyle = mix(markOn(color), color, 0.15);
  const step = 45.4;
  for (let x = 44; x < SHEET.w; x += step) ctx.fillRect(x, 0, 1.8, SHEET.h);
  for (let y = 44; y < SHEET.h; y += step) ctx.fillRect(0, y, SHEET.w, 1.8);
}

function drawTitle(pen: Pen, fit: TitleFit, size: number, accent: string) {
  const { first, second } = highlightLines(fit.lines.length);
  fit.lines.forEach((line, i) => {
    if (i === first) drawHighlight(pen.ctx, fit, line, PURPLE, mix(PURPLE, PAPER, 0.36));
    if (i === second) drawHighlight(pen.ctx, fit, line, accent, highlightFill(accent));
  });
  // All letters on top of all highlights
  for (const line of fit.lines) {
    pen.text(line.text, fit.center - line.width / 2, line.baseline, 700, size * fit.scale, INK, { tight: TITLE_TIGHT });
  }
}

/** Colored box like selected text, with a line on both sides and a dot on two corners. */
function drawHighlight(ctx: CanvasRenderingContext2D, fit: TitleFit, line: TitleLine, color: string, fill: string) {
  const left = fit.center - line.width / 2 - 8;
  const right = fit.center + line.width / 2 + 8;
  const top = line.baseline - CAP_HEIGHT * 0.93 * fit.scale;
  ctx.fillStyle = fill;
  ctx.fillRect(left, top, right - left, line.baseline - top);
  ctx.fillStyle = color;
  ctx.fillRect(left - 1, top, 2, line.baseline - top);
  ctx.fillRect(right - 1, top, 2, line.baseline - top);
  for (const [x, y] of [[left, top], [right, line.baseline]]) {
    ctx.beginPath();
    ctx.arc(x, y, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Draw around the icon's center, turned. */
function at(ctx: CanvasRenderingContext2D, place: IconPlace, turn: number, draw: () => void) {
  ctx.save();
  ctx.translate(place.x, place.y);
  ctx.rotate(((turn + (place.turn ?? 0)) * Math.PI) / 180);
  if (place.flip) ctx.scale(-1, 1);
  draw();
  ctx.restore();
}

function drawArrow(ctx: CanvasRenderingContext2D, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-27.3, -30.7);
  ctx.bezierCurveTo(-29.5, -10, -13, 5.5, 5, 5);
  ctx.bezierCurveTo(21, 4.3, 21.5, -18.5, 5, -18.7);
  ctx.bezierCurveTo(-11, -18.9, -18, 22, 27.7, 22.7);
  ctx.moveTo(19, 14);
  ctx.lineTo(28, 22.7);
  ctx.lineTo(19.7, 31);
  ctx.stroke();
}

/** Small folder with a mouse pointer at its right side. */
function drawFolder(ctx: CanvasRenderingContext2D, color: string) {
  ctx.save();
  ctx.translate(-10.5, 0);
  ctx.rotate((-25 * Math.PI) / 180);
  ctx.fillStyle = mix(color, "#000000", 0.7);
  ctx.beginPath();
  ctx.roundRect(-10, -21.5, 38, 24, 3.5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-28, -18);
  ctx.quadraticCurveTo(-28, -21.5, -24.5, -21.5);
  ctx.lineTo(-13, -21.5);
  ctx.quadraticCurveTo(-11, -21.5, -9.5, -19.8);
  ctx.lineTo(-6, -15.5);
  ctx.lineTo(28, -15.5);
  ctx.lineTo(28, 18);
  ctx.quadraticCurveTo(28, 21.5, 24.5, 21.5);
  ctx.lineTo(-24.5, 21.5);
  ctx.quadraticCurveTo(-28, 21.5, -28, 18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  [[25, -7.5], [41, -0.8], [34.8, 1.6], [40, 7], [37, 10], [31.8, 4.4], [30.4, 10.5]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = WHITE;
  ctx.fill();
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 1.1;
  ctx.lineJoin = "round";
  ctx.stroke();
}

function drawBookmark(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = PURPLE;
  ctx.strokeStyle = PURPLE;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-15.5, -23);
  ctx.lineTo(15.5, -23);
  ctx.lineTo(15.5, 23);
  ctx.lineTo(0, 12.5);
  ctx.lineTo(-15.5, 23);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawTape(pen: Pen, image: CanvasImageSource, label: string) {
  const { ctx } = pen;
  ctx.save();
  ctx.shadowColor = "rgba(40, 30, 20, 0.35)";
  // Shadows are measured in canvas pixels.
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  ctx.drawImage(image, TAPE_AT.x, TAPE_AT.y);
  ctx.restore();
  let size = 23;
  while (size > 8 && pen.width(label, 500, size, 0) > TAPE.w - 56) size -= 0.5;
  pen.text(label, TAPE.x + TAPE.w / 2 - pen.width(label, 500, size, 0) / 2, 792.5 + size * 0.33, 500, size, TAPE_INK, { tight: 0 });
}

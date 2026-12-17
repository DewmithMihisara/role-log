import { WHITE } from "./colors";
import type { PostIcon } from "./draw";

/** Letter spacing as a share of the font size. */
export const TIGHT = { headline: -0.045, number: -0.05, name: -0.035, normal: -0.015 };

/** Canvas text with weight, size and letter spacing in one call. */
export class Pen {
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

/** Company icon with rounded corners. `gray` takes the color out. */
export function drawIcon(ctx: CanvasRenderingContext2D, icon: PostIcon, x: number, y: number, size: number, gray = false) {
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
  if (gray) {
    // Works everywhere, unlike ctx.filter (missing in Safari).
    ctx.globalCompositeOperation = "saturation";
    ctx.fillStyle = "#000000";
    ctx.fillRect(x, y, size, size);
  }
  ctx.restore();
}

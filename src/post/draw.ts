import { POST_H, POST_W } from "./settings";
import { drawRows } from "./templates/rows";
import { drawTiles } from "./templates/tiles";

export interface PostIcon {
  image: CanvasImageSource;
  /** A logo on a see-through background: it gets a white plate to stay visible on any color. */
  transparent: boolean;
  /** Main color of the icon, or null if it is black and white. */
  color: string | null;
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
  /** "Top 20 by open roles" */
  subtitle: string;
  /** "Dec 17, 2026" */
  date: string;
  /** "From 204 companies" */
  source: string;
  footer: string;
  /** The RoleLog logo, once loaded. */
  logo: CanvasImageSource | null;
  /** Sorted by count, largest first. */
  tiles: PostTile[];
}

export interface PostTemplate {
  id: string;
  name: string;
  draw: (ctx: CanvasRenderingContext2D, content: PostContent, font: string) => void;
}

/** In the order of the arrows next to the preview. */
export const templates: PostTemplate[] = [
  { id: "tiles", name: "Tiles", draw: drawTiles },
  { id: "rows", name: "Rows", draw: drawRows },
];

/** Draw the whole post on the canvas. Preview and download both use this. */
export function drawPost(canvas: HTMLCanvasElement, template: PostTemplate, content: PostContent, font: string, scale: number) {
  canvas.width = POST_W * scale;
  canvas.height = POST_H * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = "high";
  template.draw(ctx, content, font);
}

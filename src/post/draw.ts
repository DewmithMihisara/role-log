import { POST_H, POST_W } from "./settings";
import { drawCards } from "./templates/cards";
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
  /** "12,345 across 210 companies": every company checked, not only the ones in the post. */
  total: string;
  footer: string;
  /** The RoleLog logo, once loaded. */
  logo: CanvasImageSource | null;
  /** Sorted by count, largest first. */
  tiles: PostTile[];
}

export interface PostFonts {
  /** The app's font. */
  app: string;
  cardSans: string;
  cardSerif: string;
}

export interface PostTemplate {
  id: string;
  name: string;
  draw: (ctx: CanvasRenderingContext2D, content: PostContent, fonts: PostFonts) => void;
}

/** In the order of the arrows next to the preview. */
export const templates: PostTemplate[] = [
  { id: "tiles", name: "Tiles", draw: (ctx, content, fonts) => drawTiles(ctx, content, fonts.app) },
  { id: "rows", name: "Rows", draw: (ctx, content, fonts) => drawRows(ctx, content, fonts.app) },
  { id: "cards", name: "Cards", draw: drawCards },
];

/** Draw the whole post on the canvas. Preview and download both use this. */
export function drawPost(canvas: HTMLCanvasElement, template: PostTemplate, content: PostContent, fonts: PostFonts, scale: number) {
  canvas.width = POST_W * scale;
  canvas.height = POST_H * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = "high";
  template.draw(ctx, content, fonts);
}

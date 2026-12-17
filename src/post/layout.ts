import { POST_H, POST_W } from "./settings";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const TITLE_W = POST_W * 0.265;
/** Preferred height of the top strip (headline + largest companies). */
const STRIP_H = POST_H * 0.265;
/** Smallest readable tile, as a share of all company tiles. */
const MIN_SHARE = 0.0095;

/**
 * Headline tile top left, the largest companies beside it, the rest below.
 * `counts` must be sorted, largest first. Tiles come back in the same order and fill the post.
 */
export function layoutPost(counts: number[]): { title: Rect; tiles: Rect[] } {
  const shares = toShares(counts);
  if (!shares.length) return { title: { x: 0, y: 0, w: POST_W, h: POST_H }, tiles: [] };

  // Put as many companies in the top strip as brings its height closest to STRIP_H.
  let best = { k: shares.length, h: POST_H };
  let sum = 0;
  for (let k = 1; k < shares.length; k++) {
    sum += shares[k - 1];
    // Height at which strip companies take exactly their share of the area left by the headline.
    const h = (sum * POST_W * POST_H) / (POST_W - TITLE_W + sum * TITLE_W);
    if (Math.abs(h - STRIP_H) < Math.abs(best.h - STRIP_H)) best = { k, h };
  }
  const { k, h } = best;
  return {
    title: { x: 0, y: 0, w: TITLE_W, h },
    tiles: [
      ...squarify(shares.slice(0, k), { x: TITLE_W, y: 0, w: POST_W - TITLE_W, h }),
      ...squarify(shares.slice(k), { x: 0, y: h, w: POST_W, h: POST_H - h }),
    ],
  };
}

/** Counts -> shares of the area. Proportional, unless the smallest tile would be too small: then differences are reduced. */
function toShares(counts: number[]): number[] {
  for (let p = 1; ; p -= 0.05) {
    const weights = counts.map((c) => Math.max(c, 1) ** Math.max(p, 0));
    const total = weights.reduce((a, b) => a + b, 0);
    if (p <= 0 || Math.min(...weights) / total >= MIN_SHARE) return weights.map((w) => w / total);
  }
}

/** Squarified treemap: fill `box` with areas proportional to `values`, keeping tiles close to square. */
function squarify(values: number[], box: Rect): Rect[] {
  const total = values.reduce((a, b) => a + b, 0);
  const areas = values.map((v) => (v / total) * box.w * box.h);
  const out: Rect[] = [];
  let { x, y, w, h } = box;

  /** Worst width/height ratio if these areas share one row along the shorter side. */
  const worst = (row: number[]) => {
    const depth = row.reduce((a, b) => a + b, 0) / Math.min(w, h);
    return Math.max(...row.map((a) => Math.max(a / depth ** 2, depth ** 2 / a)));
  };

  for (let i = 0; i < areas.length; ) {
    let end = i + 1;
    while (end < areas.length && worst(areas.slice(i, end + 1)) <= worst(areas.slice(i, end))) end++;
    const row = areas.slice(i, end);
    const sum = row.reduce((a, b) => a + b, 0);
    if (w >= h) {
      const depth = sum / h;
      let top = y;
      for (const a of row) {
        out.push({ x, y: top, w: depth, h: a / depth });
        top += a / depth;
      }
      x += depth;
      w -= depth;
    } else {
      const depth = sum / w;
      let left = x;
      for (const a of row) {
        out.push({ x: left, y, w: a / depth, h: depth });
        left += a / depth;
      }
      y += depth;
      h -= depth;
    }
    i = end;
  }
  return out;
}

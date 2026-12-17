export interface LineupRow {
  /** Positions in the original list. */
  items: number[];
  /** Font size. */
  size: number;
  /** Space between two items. */
  gap: number;
  /** Top of the letters, from the top of the box. */
  y: number;
}

/** Smallest space between two items in a row, as a share of the font size. */
const MIN_GAP = 0.3;
/** Space between two rows, as a share of the size of the row above. */
const LEADING = 0.2;
/** A row is at most this large compared with the one above, so the ranking shows. */
const STEP = 0.84;
const MAX_PER_ROW = 6;
const MAX_SIZE = 250;

/**
 * Break a list into full-width rows with the largest text that fits.
 * Order is kept and text never gets larger further down, so a bigger name always means a higher rank.
 * `widths` are the item widths at font size 1; `caps` is the letter height at font size 1.
 */
export function arrangeLineup(widths: number[], box: { width: number; height: number; caps: number }): LineupRow[] {
  let best: { score: number; rows: LineupRow[] } = { score: -1, rows: [] };

  const sum = (items: number[]) => items.reduce((a, i) => a + widths[i], 0);

  const consider = (groups: number[][]) => {
    let limit = MAX_SIZE / STEP;
    const sizes = groups.map((items) => (limit = Math.min(limit * STEP, box.width / (sum(items) + (items.length - 1) * MIN_GAP))));
    const letters = sizes.reduce((a, s) => a + s * box.caps, 0);
    const spaces = sizes.slice(0, -1).reduce((a, s) => a + s * LEADING, 0);
    const scale = Math.min(1, box.height / (letters + spaces));
    // Most ink on the page wins, as long as the smallest names stay readable.
    const ink = groups.reduce((a, items, r) => a + sum(items) * (sizes[r] * scale) ** 2, 0);
    const score = ink * (sizes.at(-1)! * scale) ** 2;
    if (score <= best.score) return;
    // Height that is left over goes between the rows.
    const extra = Math.min((box.height - (letters + spaces) * scale) / Math.max(1, groups.length - 1), 40);
    let y = 0;
    const rows = groups.map((items, r) => {
      const size = sizes[r] * scale;
      const free = box.width - sum(items) * size;
      const row = { items, size, gap: items.length > 1 ? free / (items.length - 1) : 0, y };
      y += size * (box.caps + LEADING) + extra;
      return row;
    });
    best = { score, rows };
  };

  // Every way to split the list where a row never has fewer items than the one above.
  const split = (from: number, min: number, groups: number[][]) => {
    if (from === widths.length) return consider(groups);
    for (let n = min; n <= MAX_PER_ROW && from + n <= widths.length; n++) {
      split(from + n, n, [...groups, Array.from({ length: n }, (_, i) => from + i)]);
    }
  };
  if (widths.length) split(0, 1, []);
  return best.rows;
}

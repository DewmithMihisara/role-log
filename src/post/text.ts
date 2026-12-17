export interface Counted {
  id: string;
  count: number;
}

/** Largest first; equal counts by id, so the order never jumps around. */
export const byCount = (a: Counted, b: Counted) => b.count - a.count || a.id.localeCompare(b.id);

/** "Top 20 by open roles", but only if no company left out has more roles than one that is in. */
export function subtitleFor(all: Counted[], picked: Set<string>): string {
  const inside = all.filter((c) => picked.has(c.id));
  const outside = all.filter((c) => !picked.has(c.id));
  const n = inside.length;
  const lowest = Math.min(...inside.map((c) => c.count));
  if (n > 1 && outside.every((c) => c.count <= lowest)) return `Top ${n} by open roles`;
  return `${n} ${n === 1 ? "company" : "companies"} by open roles`;
}

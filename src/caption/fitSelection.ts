import { buildCaption, LINKEDIN_LIMIT, type CaptionGroup, type CaptionOptions } from "./buildCaption";

/**
 * Decide which newly loaded companies can keep their pre-ticked jobs.
 * `current` is what's already in the caption; each group of `incoming` is added in
 * order as long as the caption stays within the limit. Returns one boolean per group.
 */
export function fitSelection(current: CaptionGroup[], incoming: CaptionGroup[], options: CaptionOptions, limit = LINKEDIN_LIMIT): boolean[] {
  const kept = [...current];
  return incoming.map((g) => {
    if (!g.jobs.length) return false;
    const fits = buildCaption([...kept, g], options).length <= limit;
    if (fits) kept.push(g);
    return fits;
  });
}

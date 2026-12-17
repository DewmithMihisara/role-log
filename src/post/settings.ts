/** Post size in layout units (4:5). */
export const POST_W = 1080;
export const POST_H = 1350;
/** The PNG is this many times larger: 2160 x 2700. */
export const EXPORT_SCALE = 2;

/** "Top N" buttons. Tiles get unreadable above the last one, so it is also the limit. */
export const PICK_SIZES = [10, 20, 30] as const;
export const DEFAULT_PICK = 20;
export const MAX_PICKED = 30;

/** Companies per API request: two rounds of 10 stay under Vercel's time limit even if every board times out. */
export const MAX_PER_REQUEST = 20;

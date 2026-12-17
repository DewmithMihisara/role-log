import { describe, expect, it } from "vitest";
import { arrangeLineup } from "@/post/lineupLayout";

describe("arrangeLineup", () => {
  const box = { width: 968, height: 680, caps: 0.72 };
  // Widths of short and long names, at font size 1.
  const widths = (n: number) => Array.from({ length: n }, (_, i) => 2 + ((i * 7) % 11) * 0.6);

  it.each([1, 2, 3, 10, 20, 30])("places all %i companies in order, inside the box, never larger further down", (n) => {
    const w = widths(n);
    const rows = arrangeLineup(w, box);
    expect(rows.flatMap((r) => r.items)).toEqual(w.map((_, i) => i));
    rows.forEach((r, i) => {
      const rowWidth = r.items.reduce((a, k) => a + w[k] * r.size, 0) + r.gap * (r.items.length - 1);
      expect(rowWidth).toBeLessThanOrEqual(box.width + 0.01);
      expect(r.y + r.size * box.caps).toBeLessThanOrEqual(box.height + 0.01);
      expect(r.size).toBeGreaterThan(20);
      if (i) {
        expect(r.size).toBeLessThanOrEqual(rows[i - 1].size);
        expect(r.y).toBeGreaterThan(rows[i - 1].y + rows[i - 1].size * box.caps);
      }
    });
  });

  it("handles an empty list", () => expect(arrangeLineup([], box)).toEqual([]));
});

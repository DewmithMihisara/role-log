/** Save the canvas as a PNG file. Resolves to false if the browser couldn't create it. */
export function downloadPng(canvas: HTMLCanvasElement, name: string): Promise<boolean> {
  return new Promise((resolve) =>
    canvas.toBlob((blob) => {
      if (!blob) return resolve(false);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      resolve(true);
    }, "image/png"),
  );
}

/** Local date as 2026-12-17 (how sv-SE writes it). */
export const fileDate = (date: Date) => date.toLocaleDateString("sv-SE");

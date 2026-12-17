import { api } from "@/lib/api";
import { mainColor } from "./colors";
import type { PostIcon } from "./draw";

export interface LoadedIcon extends PostIcon {
  /** Main color of the icon, or null if it is black and white. */
  color: string | null;
}

/** The RoleLog logo: black on a see-through or white background. */
export async function loadLogo(): Promise<ImageBitmap> {
  const res = await fetch("/logo.png");
  if (!res.ok) throw new Error(`Logo failed (${res.status})`);
  return createImageBitmap(await res.blob());
}

const cache = new Map<string, Promise<LoadedIcon | null>>();

/** Load a company's icon once. Null if it has none; failed requests are tried again next time. */
export function loadIcon(companyId: string): Promise<LoadedIcon | null> {
  let icon = cache.get(companyId);
  if (!icon) {
    icon = fetchIcon(companyId).catch(() => {
      cache.delete(companyId);
      return null;
    });
    cache.set(companyId, icon);
  }
  return icon;
}

async function fetchIcon(companyId: string): Promise<LoadedIcon | null> {
  const res = await api(`/api/logo?id=${encodeURIComponent(companyId)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Icon failed (${res.status})`);
  const image = await createImageBitmap(await res.blob());

  const size = 48;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  let clear = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 128) clear++;
  return {
    image,
    color: mainColor(data),
    // Round or rounded app icons are only clear in the corners; they bring their own background.
    transparent: clear / (size * size) > 0.25,
  };
}

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

export class HttpError extends Error {
  constructor(
    public status: number,
    public url: string,
  ) {
    super(`HTTP ${status} for ${url}`);
  }
}

async function request(url: string, init: RequestInit = {}, timeoutMs = 20_000): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: { "user-agent": USER_AGENT, accept: "application/json, text/html;q=0.9", ...init.headers },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new HttpError(res.status, url);
  return res;
}

export async function fetchJson<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const res = await request(url, init);
  return (await res.json()) as T;
}

export async function fetchText(url: string, init?: RequestInit): Promise<string> {
  const res = await request(url, init);
  return res.text();
}

/** Turns "2026-12-08 09:00:31 UTC", epoch ms, etc. into ISO, or null. */
export function toIso(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  const d =
    typeof value === "number"
      ? new Date(value)
      : new Date(String(value).replace(" UTC", "Z").replace(/^(\d{4}-\d{2}-\d{2}) /, "$1T"));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** 140000 -> "140K", 1500000 -> "1.5M" */
export function shortMoney(n: number): string {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}K`;
  return String(n);
}

const CURRENCY_SYMBOL: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", CAD: "CA$", AUD: "A$", INR: "₹" };

export function formatRange(min?: number | null, max?: number | null, currency = "USD"): string | null {
  if (!min && !max) return null;
  const sym = CURRENCY_SYMBOL[currency?.toUpperCase()] ?? `${currency} `;
  if (min && max && min !== max) return `${sym}${shortMoney(min)} – ${sym}${shortMoney(max)}`;
  return `${sym}${shortMoney((min || max)!)}`;
}

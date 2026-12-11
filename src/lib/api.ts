/**
 * fetch() for our own API. On 401 it tries one silent token refresh and retries;
 * if that fails too, it sends the user to the login page.
 */
let refreshing: Promise<boolean> | null = null;

export function refreshSession(): Promise<boolean> {
  refreshing ??= fetch("/api/auth/refresh", { method: "POST" })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => setTimeout(() => (refreshing = null), 0));
  return refreshing;
}

export function goToLogin() {
  const next = window.location.pathname + window.location.search;
  window.location.href = next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`;
}

export async function api(input: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(input, init);
  if (res.status !== 401) return res;
  if (await refreshSession()) {
    const again = await fetch(input, init);
    if (again.status !== 401) return again;
  }
  goToLogin();
  // Keep callers waiting while the browser navigates away.
  return new Promise<Response>(() => {});
}

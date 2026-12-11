/**
 * Server-side session helpers for API route handlers.
 * proxy.ts already blocks unauthenticated requests; these re-check inside every
 * route (defence in depth) and also verify the token isn't revoked (DB token_version).
 */
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { ACCESS_COOKIE, ACCESS_TTL_S, REFRESH_COOKIE, REFRESH_TTL_S, signToken, verifyToken } from "./jwt";
import { findUserById, type User } from "./usersRepo";

const secure = process.env.NODE_ENV === "production";

export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] || req.headers.get("x-real-ip") || "unknown").trim().slice(0, 64);
}

/** CSRF guard: state-changing requests must come from our own origin. */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const unauthorized = () => json({ error: "Unauthorized" }, 401);

/** Verify the access token and that it hasn't been revoked. */
export async function requireUser(req: NextRequest): Promise<User | null> {
  const claims = await verifyToken(req.cookies.get(ACCESS_COOKIE)?.value, "access");
  if (!claims) return null;
  const user = await findUserById(await getDb(), Number(claims.sub));
  if (!user || user.tokenVersion !== claims.ver) return null;
  return user;
}

export async function setSessionCookies(res: NextResponse, user: User) {
  const claims = { sub: String(user.id), username: user.username, ver: user.tokenVersion };
  const [access, refresh] = await Promise.all([signToken(claims, "access"), signToken(claims, "refresh")]);
  res.cookies.set(ACCESS_COOKIE, access, { httpOnly: true, secure, sameSite: "strict", path: "/", maxAge: ACCESS_TTL_S });
  res.cookies.set(REFRESH_COOKIE, refresh, { httpOnly: true, secure, sameSite: "strict", path: "/api/auth", maxAge: REFRESH_TTL_S });
}

export function clearSessionCookies(res: NextResponse) {
  res.cookies.set(ACCESS_COOKIE, "", { httpOnly: true, secure, sameSite: "strict", path: "/", maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, "", { httpOnly: true, secure, sameSite: "strict", path: "/api/auth", maxAge: 0 });
}

type Handler = (req: NextRequest, user: User) => Promise<Response>;

/**
 * Wrap a route handler: CSRF check on mutating methods, auth + revocation check,
 * and a generic 500 that never leaks internals.
 */
export function withAuth(handler: Handler) {
  return async (req: NextRequest): Promise<Response> => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD" && !sameOrigin(req)) return json({ error: "Bad origin" }, 403);
      const user = await requireUser(req);
      if (!user) return unauthorized();
      return await handler(req, user);
    } catch (e) {
      console.error(`[${req.method} ${req.nextUrl.pathname}]`, e);
      return json({ error: "Something went wrong" }, 500);
    }
  };
}

/** Read a JSON body with a size cap. Returns null if missing, too big or malformed. */
export async function readJson<T>(req: NextRequest, maxBytes = 256 * 1024): Promise<T | null> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) return null;
  const text = await req.text().catch(() => "");
  if (!text || text.length > maxBytes) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

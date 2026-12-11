import type { NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { ACCESS_COOKIE, REFRESH_COOKIE, verifyToken } from "@/auth/jwt";
import { clearSessionCookies, json, sameOrigin } from "@/auth/session";
import { findUserById, revokeSessions } from "@/auth/usersRepo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST -> clear cookies and revoke every session of this user (all devices). */
export async function POST(req: NextRequest) {
  const res = json({ ok: true });
  clearSessionCookies(res);
  try {
    if (!sameOrigin(req)) return json({ error: "Bad origin" }, 403);
    const claims =
      (await verifyToken(req.cookies.get(ACCESS_COOKIE)?.value, "access")) ??
      (await verifyToken(req.cookies.get(REFRESH_COOKIE)?.value, "refresh"));
    if (claims) {
      const db = await getDb();
      const user = await findUserById(db, Number(claims.sub));
      if (user && user.tokenVersion === claims.ver) await revokeSessions(db, user.id);
    }
  } catch (e) {
    console.error("[logout]", e);
  }
  return res;
}

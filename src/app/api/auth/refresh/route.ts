import type { NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { REFRESH_COOKIE, verifyToken } from "@/auth/jwt";
import { clearSessionCookies, json, sameOrigin, setSessionCookies } from "@/auth/session";
import { findUserById } from "@/auth/usersRepo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST -> rotate both tokens if the refresh token is valid and not revoked. */
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) return json({ error: "Bad origin" }, 403);
    const claims = await verifyToken(req.cookies.get(REFRESH_COOKIE)?.value, "refresh");
    const user = claims ? await findUserById(await getDb(), Number(claims.sub)) : undefined;
    if (!claims || !user || user.tokenVersion !== claims.ver) {
      const res = json({ error: "Unauthorized" }, 401);
      clearSessionCookies(res);
      return res;
    }
    const res = json({ username: user.username });
    await setSessionCookies(res, user);
    return res;
  } catch (e) {
    console.error("[refresh]", e);
    return json({ error: "Something went wrong" }, 500);
  }
}

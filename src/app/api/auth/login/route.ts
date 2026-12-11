import type { NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { clientIp, json, readJson, sameOrigin, setSessionCookies } from "@/auth/session";
import { attemptLogin } from "@/auth/usersRepo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MESSAGES = {
  invalid: { status: 401, error: "Invalid username or password" },
  locked: { status: 423, error: "Too many failed attempts. Try again in 15 minutes." },
  rate_limited: { status: 429, error: "Too many attempts from your network. Try again later." },
} as const;

/** POST { username, password } -> sets HttpOnly session cookies. */
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) return json({ error: "Bad origin" }, 403);
    const body = await readJson<{ username?: unknown; password?: unknown }>(req, 4096);
    if (!body) return json({ error: "Invalid request" }, 400);

    const result = await attemptLogin(await getDb(), body.username, body.password, clientIp(req));
    if (!result.ok) {
      const m = MESSAGES[result.reason];
      return json({ error: m.error }, m.status);
    }
    const res = json({ username: result.user.username });
    await setSessionCookies(res, result.user);
    return res;
  } catch (e) {
    console.error("[login]", e);
    return json({ error: "Something went wrong" }, 500);
  }
}

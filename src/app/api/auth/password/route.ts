import { getDb } from "@/db/client";
import { json, readJson, setSessionCookies, withAuth } from "@/auth/session";
import { changePassword } from "@/auth/usersRepo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST { current, next } -> change password, sign out other devices, keep this one signed in. */
export const POST = withAuth(async (req, user) => {
  const body = await readJson<{ current?: unknown; next?: unknown }>(req, 4096);
  if (!body) return json({ error: "Invalid request" }, 400);
  const result = await changePassword(await getDb(), user.id, body.current, body.next);
  if (!result.ok) return json({ error: result.error }, 400);
  const res = json({ ok: true });
  await setSessionCookies(res, result.user);
  return res;
});

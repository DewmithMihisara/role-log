import { json, withAuth } from "@/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET -> the signed-in user. */
export const GET = withAuth(async (_req, user) => json({ username: user.username, lastLoginAt: user.lastLoginAt }));

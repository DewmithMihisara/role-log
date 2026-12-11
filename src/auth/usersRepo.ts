import { and, count, eq, gt, lt, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { loginAttempts, users } from "@/db/schema";
import { checkPassword, dummyCheck, hashPassword, normalizeUsername, passwordProblem, validUsername } from "./password";

export const MAX_FAILED = 5;
export const LOCK_MS = 15 * 60 * 1000;
export const IP_WINDOW_MS = 15 * 60 * 1000;
export const IP_MAX_FAILS = 10;

export type User = typeof users.$inferSelect;

export async function findUserById(db: Db, id: number): Promise<User | undefined> {
  const [u] = await db.select().from(users).where(eq(users.id, id));
  return u;
}

export async function createUser(db: Db, username: string, password: string, now = new Date()): Promise<User> {
  const name = normalizeUsername(username);
  if (!validUsername(name)) throw new Error("Username must be 3-32 chars: a-z, 0-9, _ . -");
  const problem = passwordProblem(password);
  if (problem) throw new Error(problem);
  const [u] = await db
    .insert(users)
    .values({ username: name, passwordHash: await hashPassword(password), createdAt: now.toISOString() })
    .returning();
  return u;
}

export type LoginResult =
  | { ok: true; user: User }
  | { ok: false; reason: "invalid" | "locked" | "rate_limited" };

/**
 * Check credentials with brute-force protection:
 *  - per IP: at most IP_MAX_FAILS failures per IP_WINDOW_MS
 *  - per account: MAX_FAILED failures lock it for LOCK_MS
 *  - same work (one bcrypt compare) whether or not the user exists
 */
export async function attemptLogin(db: Db, rawUsername: unknown, password: unknown, ip: string, now = new Date()): Promise<LoginResult> {
  const since = new Date(now.getTime() - IP_WINDOW_MS).toISOString();
  const [{ n: ipFails }] = await db
    .select({ n: count() })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.ip, ip), gt(loginAttempts.at, since)));
  if (ipFails >= IP_MAX_FAILS) return { ok: false, reason: "rate_limited" };

  const username = normalizeUsername(rawUsername);
  const pass = typeof password === "string" ? password : "";
  const fail = async (reason: "invalid" | "locked" = "invalid"): Promise<LoginResult> => {
    await db.insert(loginAttempts).values({ ip, at: now.toISOString() });
    // Housekeeping: forget attempts older than a day.
    await db.delete(loginAttempts).where(lt(loginAttempts.at, new Date(now.getTime() - 86_400_000).toISOString()));
    return { ok: false, reason };
  };

  const [user] = validUsername(username) ? await db.select().from(users).where(eq(users.username, username)) : [];
  if (!user || passwordProblem(pass)) {
    await dummyCheck(pass.slice(0, 72));
    return fail();
  }

  const passOk = await checkPassword(pass, user.passwordHash);
  if (user.lockedUntil && user.lockedUntil > now.toISOString()) return fail("locked");

  if (!passOk) {
    const [{ failedAttempts }] = await db
      .update(users)
      .set({ failedAttempts: sql`${users.failedAttempts} + 1` })
      .where(eq(users.id, user.id))
      .returning({ failedAttempts: users.failedAttempts });
    if (failedAttempts >= MAX_FAILED) {
      await db
        .update(users)
        .set({ failedAttempts: 0, lockedUntil: new Date(now.getTime() + LOCK_MS).toISOString() })
        .where(eq(users.id, user.id));
      return fail("locked");
    }
    return fail();
  }

  const [fresh] = await db
    .update(users)
    .set({ failedAttempts: 0, lockedUntil: null, lastLoginAt: now.toISOString() })
    .where(eq(users.id, user.id))
    .returning();
  return { ok: true, user: fresh };
}

/** Invalidate every JWT issued to this user (logout everywhere). */
export async function revokeSessions(db: Db, userId: number): Promise<User | undefined> {
  const [u] = await db
    .update(users)
    .set({ tokenVersion: sql`${users.tokenVersion} + 1` })
    .where(eq(users.id, userId))
    .returning();
  return u;
}

/** Change password after re-checking the current one. Revokes all other sessions. */
export async function changePassword(db: Db, userId: number, current: unknown, next: unknown): Promise<{ ok: true; user: User } | { ok: false; error: string }> {
  const user = await findUserById(db, userId);
  if (!user) return { ok: false, error: "User not found" };
  if (typeof current !== "string" || !(await checkPassword(current.slice(0, PASSWORD_INPUT_MAX), user.passwordHash))) {
    return { ok: false, error: "Current password is incorrect" };
  }
  const problem = passwordProblem(next);
  if (problem) return { ok: false, error: problem };
  if (next === current) return { ok: false, error: "New password must be different" };
  const [u] = await db
    .update(users)
    .set({ passwordHash: await hashPassword(next as string), tokenVersion: sql`${users.tokenVersion} + 1` })
    .where(eq(users.id, userId))
    .returning();
  return { ok: true, user: u };
}

const PASSWORD_INPUT_MAX = 128;

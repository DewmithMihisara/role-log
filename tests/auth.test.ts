import { beforeAll, describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import { signToken, verifyToken } from "@/auth/jwt";
import { attemptLogin, changePassword, createUser, IP_MAX_FAILS, MAX_FAILED, revokeSessions } from "@/auth/usersRepo";
import { testDb } from "./pgdb";

beforeAll(() => {
  process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123456";
});

const claims = { sub: "1", username: "dew", ver: 0 };

describe("jwt", () => {
  it("round-trips and enforces token type", async () => {
    const access = await signToken(claims, "access");
    expect(await verifyToken(access, "access")).toMatchObject({ sub: "1", username: "dew", ver: 0 });
    expect(await verifyToken(access, "refresh")).toBeNull();
  });

  it("rejects expired, tampered and foreign tokens", async () => {
    const old = await signToken(claims, "access", new Date(Date.now() - 16 * 60 * 1000));
    expect(await verifyToken(old, "access")).toBeNull();

    const t = await signToken(claims, "access");
    const [h, , s] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ ...claims, typ: "access", ver: 99 })).toString("base64url");
    expect(await verifyToken(`${h}.${forged}.${s}`, "access")).toBeNull();

    const otherKey = await new SignJWT({ username: "dew", ver: 0, typ: "access" })
      .setProtectedHeader({ alg: "HS256" }).setSubject("1").setIssuer("rolelog").setAudience("rolelog-app")
      .setExpirationTime("15m").sign(new TextEncoder().encode("another-secret-another-secret-another"));
    expect(await verifyToken(otherKey, "access")).toBeNull();

    const none = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from(JSON.stringify({ ...claims, typ: "access" })).toString("base64url")}.`;
    expect(await verifyToken(none, "access")).toBeNull();
    expect(await verifyToken(undefined, "access")).toBeNull();
  });
});

describe("login", () => {
  it("accepts the right password, normalizes username, rejects wrong ones generically", async () => {
    const db = await testDb();
    await createUser(db, "Dew", "correct horse battery");
    expect((await attemptLogin(db, "DEW", "correct horse battery", "1.1.1.1")).ok).toBe(true);
    expect(await attemptLogin(db, "dew", "wrong password!", "1.1.1.1")).toEqual({ ok: false, reason: "invalid" });
    expect(await attemptLogin(db, "nobody", "whatever123", "1.1.1.1")).toEqual({ ok: false, reason: "invalid" });
  });

  it("locks the account after repeated failures, even with the right password", async () => {
    const db = await testDb();
    await createUser(db, "dew", "correct horse battery");
    const now = new Date("2026-01-01T00:00:00Z");
    for (let i = 0; i < MAX_FAILED - 1; i++) expect((await attemptLogin(db, "dew", "bad password", `10.0.0.${i}`, now)).ok).toBe(false);
    expect(await attemptLogin(db, "dew", "bad password", "10.0.1.1", now)).toEqual({ ok: false, reason: "locked" });
    expect(await attemptLogin(db, "dew", "correct horse battery", "10.0.1.2", now)).toEqual({ ok: false, reason: "locked" });
    // After the lock expires it works again.
    const later = new Date(now.getTime() + 16 * 60 * 1000);
    expect((await attemptLogin(db, "dew", "correct horse battery", "10.0.1.3", later)).ok).toBe(true);
  });

  it("rate-limits an IP across usernames", async () => {
    const db = await testDb();
    for (let i = 0; i < IP_MAX_FAILS; i++) await attemptLogin(db, `user${i}`, "whatever123", "9.9.9.9");
    expect(await attemptLogin(db, "someone", "whatever123", "9.9.9.9")).toEqual({ ok: false, reason: "rate_limited" });
    expect((await attemptLogin(db, "someone", "whatever123", "8.8.8.8")).ok).toBe(false);
  });

  it("revokes sessions on logout and password change", async () => {
    const db = await testDb();
    const u = await createUser(db, "dew", "correct horse battery");
    expect((await revokeSessions(db, u.id))!.tokenVersion).toBe(1);
    expect(await changePassword(db, u.id, "nope-nope", "new password 1")).toEqual({ ok: false, error: "Current password is incorrect" });
    const r = await changePassword(db, u.id, "correct horse battery", "new password 1");
    expect(r.ok && r.user.tokenVersion).toBe(2);
    expect((await attemptLogin(db, "dew", "new password 1", "1.1.1.1")).ok).toBe(true);
  });
});

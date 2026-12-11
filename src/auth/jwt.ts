/**
 * JWT helpers. Only depends on `jose` so it's safe to import from proxy.ts.
 * Tokens are HS256, signed with JWT_SECRET, and always carry a `typ` claim so an
 * access token can't be used as a refresh token (or the other way round).
 */
import { jwtVerify, SignJWT, errors } from "jose";

export const ACCESS_COOKIE = "rl_access";
export const REFRESH_COOKIE = "rl_refresh";
export const ACCESS_TTL_S = 15 * 60; // 15 minutes
export const REFRESH_TTL_S = 7 * 24 * 60 * 60; // 7 days

const ISSUER = "rolelog";
const AUDIENCE = "rolelog-app";
const ALG = "HS256";

export type TokenType = "access" | "refresh";

export interface TokenClaims {
  /** User id. */
  sub: string;
  username: string;
  /** users.token_version at issue time. A bump revokes the token. */
  ver: number;
  typ: TokenType;
}

let cachedKey: Uint8Array | undefined;
function secretKey(): Uint8Array {
  if (cachedKey) return cachedKey;
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be set and at least 32 characters (generate: openssl rand -base64 48)");
  }
  return (cachedKey = new TextEncoder().encode(secret));
}

export async function signToken(claims: Omit<TokenClaims, "typ">, typ: TokenType, now = new Date()): Promise<string> {
  const iat = Math.floor(now.getTime() / 1000);
  return new SignJWT({ username: claims.username, ver: claims.ver, typ })
    .setProtectedHeader({ alg: ALG, typ: "JWT" })
    .setSubject(claims.sub)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(iat)
    .setExpirationTime(iat + (typ === "access" ? ACCESS_TTL_S : REFRESH_TTL_S))
    .setJti(crypto.randomUUID())
    .sign(secretKey());
}

/** Returns the claims, or null for any invalid / expired / wrong-type token. Never throws. */
export async function verifyToken(token: string | undefined, typ: TokenType, now?: Date): Promise<TokenClaims | null> {
  if (!token || token.length > 4096) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: [ALG], // pin the algorithm: rejects "none" and alg-confusion tricks
      issuer: ISSUER,
      audience: AUDIENCE,
      currentDate: now,
    });
    if (payload.typ !== typ || typeof payload.sub !== "string" || typeof payload.username !== "string" || typeof payload.ver !== "number") {
      return null;
    }
    return { sub: payload.sub, username: payload.username, ver: payload.ver, typ };
  } catch (e) {
    if (e instanceof errors.JOSEError) return null;
    throw e; // e.g. missing JWT_SECRET: a config bug, surface it
  }
}

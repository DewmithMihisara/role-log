import bcrypt from "bcryptjs";

const COST = 12;

export const USERNAME_RE = /^[a-z0-9_.-]{3,32}$/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128; // bcrypt only uses 72 bytes; also caps hashing cost of huge inputs

export const normalizeUsername = (u: unknown) => (typeof u === "string" ? u.trim().toLowerCase() : "");

export function validUsername(u: string) {
  return USERNAME_RE.test(u);
}

/** Returns an error message, or null when the password is acceptable. */
export function passwordProblem(p: unknown): string | null {
  if (typeof p !== "string") return "Password is required";
  if (p.length < PASSWORD_MIN) return `Password must be at least ${PASSWORD_MIN} characters`;
  if (p.length > PASSWORD_MAX) return `Password must be at most ${PASSWORD_MAX} characters`;
  if (new TextEncoder().encode(p).length > 72) return "Password is too long (max 72 bytes)";
  return null;
}

export const hashPassword = (p: string) => bcrypt.hash(p, COST);
export const checkPassword = (p: string, hash: string) => bcrypt.compare(p, hash);

/** A real hash of a random string: compared against when the user doesn't exist, so timing doesn't reveal it. */
let dummyHash: Promise<string> | undefined;
export async function dummyCheck(p: string) {
  dummyHash ??= bcrypt.hash(crypto.randomUUID(), COST);
  return bcrypt.compare(p, await dummyHash);
}

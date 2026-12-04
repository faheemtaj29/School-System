import bcrypt from "bcryptjs";
import { createHash, timingSafeEqual } from "node:crypto";

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function verifySetupKey(value: string, configured: string | undefined) {
  if (!configured || configured.length < 32 || !value) return false;
  const expected = createHash("sha256").update(configured).digest();
  const actual = createHash("sha256").update(value).digest();
  return timingSafeEqual(expected, actual);
}

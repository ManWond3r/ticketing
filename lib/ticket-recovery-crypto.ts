import { createHash, timingSafeEqual } from "node:crypto";

export function hashRecoveryToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function recoveryTokenMatches(token: string, storedHash: string): boolean {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || !/^[a-f0-9]{64}$/i.test(storedHash)) return false;
  const presentedHash = Buffer.from(hashRecoveryToken(token), "hex");
  const expectedHash = Buffer.from(storedHash, "hex");
  return timingSafeEqual(presentedHash, expectedHash);
}

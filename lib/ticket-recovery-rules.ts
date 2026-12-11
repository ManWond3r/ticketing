const RECOVERY_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function isValidRecoveryToken(token: unknown): token is string {
  if (typeof token !== "string" || !RECOVERY_TOKEN_PATTERN.test(token)) return false;
  const last = token.charCodeAt(token.length - 1);
  const finalDigit = last >= 65 && last <= 90 ? last - 65 : last >= 97 && last <= 122 ? last - 97 + 26 : last >= 48 && last <= 57 ? last - 48 + 52 : last === 45 ? 62 : 63;
  // 32 bytes encode to 43 base64url characters with two zero padding bits.
  return finalDigit % 4 === 0;
}

export function isCompleteTicketBundle(
  status: string,
  type: string,
  expectedQuantity: number,
  codes: unknown[]
): codes is string[] {
  return (
    status === "completed" &&
    type === "ticket" &&
    Number.isSafeInteger(expectedQuantity) &&
    expectedQuantity > 0 &&
    codes.length === expectedQuantity &&
    codes.every((code) => typeof code === "string" && code.length > 0 && code === code.trim()) &&
    new Set(codes).size === expectedQuantity
  );
}

const pollDelaysMs = [2_000, 3_000, 5_000, 8_000, 13_000, 20_000, 30_000, 45_000, 60_000] as const;

export function ticketPollDelayMs(attempt: number): number {
  const index = Math.max(0, Math.floor(attempt));
  return pollDelaysMs[Math.min(index, pollDelaysMs.length - 1)];
}

export const AUTO_TICKET_POLL_WINDOW_MS = 10 * 60 * 1000;

export function recoveryExpiryIso(ttlDaysValue: string | undefined, now = Date.now()): string | null {
  if (ttlDaysValue === undefined || ttlDaysValue.trim() === "" || ttlDaysValue.trim() === "0") return null;
  const days = Number(ttlDaysValue);
  if (!Number.isSafeInteger(days) || days < 0) throw new Error("TICKET_RECOVERY_TOKEN_TTL_DAYS must be a non-negative whole number");
  const expiry = new Date(now + days * 24 * 60 * 60 * 1000);
  if (Number.isNaN(expiry.getTime())) throw new Error("TICKET_RECOVERY_TOKEN_TTL_DAYS is outside the supported date range");
  return expiry.toISOString();
}

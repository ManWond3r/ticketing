import { normalisePhone } from "@/lib/contestant-rules";

export function isVotingOpen(votingEndsAt: string | null | undefined, now = Date.now()): boolean {
  if (!votingEndsAt) return false;
  const end = Date.parse(votingEndsAt);
  return Number.isFinite(end) && end > now;
}

export function matchesConfirmedPayment(input: {
  storedCheckoutRequestId: string;
  callbackCheckoutRequestId: string;
  expectedAmount: number;
  callbackAmount: number;
  expectedPhone: string;
  callbackPhone: string;
  receipt: unknown;
}): boolean {
  const callbackPhone = normalisePhone(input.callbackPhone);
  const expectedPhone = normalisePhone(input.expectedPhone);
  return (
    input.storedCheckoutRequestId === input.callbackCheckoutRequestId &&
    Number.isSafeInteger(input.expectedAmount) &&
    Number.isSafeInteger(input.callbackAmount) &&
    input.expectedAmount > 0 &&
    input.callbackAmount === input.expectedAmount &&
    !!expectedPhone &&
    callbackPhone === expectedPhone &&
    typeof input.receipt === "string" &&
    input.receipt.trim().length > 0
  );
}

import { supabaseAdmin } from "./supabase-admin";

// Turns 0712345678, +254712345678 or 254712345678 into 254712345678
export function normalisePhone(input: string): string | null {
  const m = input.replace(/[\s-]/g, "").match(/^(?:\+?254|0)([17]\d{8})$/);
  return m ? `254${m[1]}` : null;
}

// Sends the M-Pesa prompt. Only the mock exists for now; IntaSend goes here later.
export async function initiatePayment(tx: { id: string; phone: string; amount: number }) {
  if (process.env.PAYMENT_PROVIDER === "mock") {
    return { providerRef: `mock_${tx.id}` };
  }
  throw new Error("Payments are not configured");
}

// Marks a payment completed and creates the tickets or votes, all in one
// database step. Safe to call twice: a completed payment is never redone.
export async function fulfilTransaction(transactionId: string, receipt: string) {
  const { data, error } = await supabaseAdmin.rpc("fulfil_transaction", {
    p_tx: transactionId,
    p_receipt: receipt,
  });
  if (error) throw new Error(error.message);
  return data === true;
}
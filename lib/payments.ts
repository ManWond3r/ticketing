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

// Marks a pending payment as completed and creates the tickets or votes.
// Safe to call twice: only the first call finds a "pending" row to update.
export async function fulfilTransaction(transactionId: string, receipt: string) {
  const { data: tx } = await supabaseAdmin
    .from("transactions")
    .update({ status: "completed", mpesa_receipt: receipt })
    .eq("id", transactionId)
    .eq("status", "pending")
    .select()
    .maybeSingle();

  if (!tx) return false; // already processed

  if (tx.type === "ticket") {
    const rows = Array.from({ length: tx.quantity }, () => ({
      transaction_id: tx.id,
      event_id: tx.event_id,
    }));
    await supabaseAdmin.from("tickets").insert(rows);
  } else {
    await supabaseAdmin.from("votes").insert({
      transaction_id: tx.id,
      contestant_id: tx.contestant_id,
      quantity: tx.quantity,
    });
  }
  return true;
}
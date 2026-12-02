import { supabaseAdmin } from "./supabase-admin";
import { initiateDarajaStkPush } from "@/lib/daraja";

export { normalisePhone } from "./contestant-rules";

// Daraja acceptance only means the prompt was created; fulfillment waits for a verified callback.
export async function initiatePayment(tx: {
  id: string;
  phone: string;
  amount: number;
  type: "ticket" | "vote";
}) {
  const result = await initiateDarajaStkPush({
    transactionId: tx.id,
    phone: tx.phone,
    amount: tx.amount,
    type: tx.type,
  });
  return { providerRef: result.checkoutRequestId };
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

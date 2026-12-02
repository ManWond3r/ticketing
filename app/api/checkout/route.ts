import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { normalisePhone, initiatePayment, fulfilTransaction } from "@/lib/payments";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  if (process.env.PAYMENT_PROVIDER !== "mock") {
    return fail("Payments are not available yet.", 503);
  }

  const body = await req.json().catch(() => null);
  if (!body) return fail("Invalid request");

  const { eventId, type, contestantId } = body;
  const quantity = Number(body.quantity);
  const phone = normalisePhone(String(body.phone ?? ""));

  if (!phone) return fail("Enter a valid Safaricom number, e.g. 0712345678");
  if (type !== "ticket" && type !== "vote") return fail("Invalid request");
  const max = type === "ticket" ? 10 : 100;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > max) {
    return fail(`Quantity must be between 1 and ${max}`);
  }

  // Load the event and work out the price ON THE SERVER, never trusting the browser
  const { data: event } = await supabaseAdmin
    .from("events")
    .select("id, status, ticket_price, vote_price, voting_ends_at")
    .eq("id", eventId)
    .maybeSingle();
  if (!event || event.status !== "published") return fail("Event not found", 404);

  let unitPrice: number;
  if (type === "ticket") {
    unitPrice = Number(event.ticket_price);
    if (unitPrice <= 0) return fail("Free tickets are not supported yet");
  } else {
    if (!event.vote_price || !event.voting_ends_at || new Date(event.voting_ends_at) < new Date()) {
      return fail("Voting is closed for this event");
    }
    const { data: contestant } = await supabaseAdmin
      .from("contestants")
      .select("id")
      .eq("id", contestantId)
      .eq("event_id", event.id)
      .eq("status", "approved")
      .maybeSingle();
    if (!contestant) return fail("Contestant not found", 404);
    unitPrice = Number(event.vote_price);
  }
  const amount = unitPrice * quantity;

  // Only one pending payment per phone per event at a time (blocks spamming)
  const since = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const { count } = await supabaseAdmin
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("event_id", event.id)
    .eq("phone", phone)
    .eq("status", "pending")
    .gte("created_at", since);
  if (count) return fail("You already have a payment in progress. Check your phone.", 429);

  const { data: tx, error } = await supabaseAdmin
    .from("transactions")
    .insert({
      event_id: event.id,
      type,
      quantity,
      amount,
      phone,
      contestant_id: type === "vote" ? contestantId : null,
    })
    .select("id")
    .single();
  if (error || !tx) return fail("Could not start payment", 500);

  try {
    const { providerRef } = await initiatePayment({ id: tx.id, phone, amount });
    const { error: updateError } = await supabaseAdmin
      .from("transactions")
      .update({ provider_ref: providerRef })
      .eq("id", tx.id);
    if (updateError) throw updateError;

    // MOCK ONLY: pretend M-Pesa confirmed straight away.
    // With a real provider, the callback route does this instead.
    const fulfilled = await fulfilTransaction(tx.id, `MOCK${Date.now()}`);
    if (!fulfilled) throw new Error("Transaction could not be fulfilled");
  } catch {
    await supabaseAdmin.from("transactions").update({ status: "failed" }).eq("id", tx.id);
    return fail("Payment could not be started", 502);
  }

  return NextResponse.json({ transactionId: tx.id });
}

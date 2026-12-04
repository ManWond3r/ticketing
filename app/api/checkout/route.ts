import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { normalisePhone, initiatePayment } from "@/lib/payments";
import { DarajaInitiationError } from "@/lib/daraja";
import { isVotingOpen } from "@/lib/payment-rules";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("Invalid request");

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
  const { data: event, error: eventError } = await supabaseAdmin
    .from("events")
    .select("id, status, ticket_price, vote_price, voting_ends_at")
    .eq("id", eventId)
    .maybeSingle();
  if (eventError) return fail("Could not load event. Try again.", 500);
  if (!event || event.status !== "published") return fail("Event not found", 404);

  let unitPrice: number;
  if (type === "ticket") {
    unitPrice = Number(event.ticket_price);
    if (!Number.isSafeInteger(unitPrice) || unitPrice <= 0) return fail("Ticket price must be a positive whole KES amount");
  } else {
    if (!event.vote_price || !isVotingOpen(event.voting_ends_at)) {
      return fail("Voting is closed for this event");
    }
    const { data: contestant, error: contestantError } = await supabaseAdmin
      .from("contestants")
      .select("id")
      .eq("id", contestantId)
      .eq("event_id", event.id)
      .eq("status", "approved")
      .maybeSingle();
    if (contestantError) return fail("Could not verify contestant eligibility. Try again.", 500);
    if (!contestant) return fail("Contestant not found or not approved", 404);
    unitPrice = Number(event.vote_price);
    if (!Number.isSafeInteger(unitPrice) || unitPrice <= 0) return fail("Vote price must be a positive whole KES amount", 500);
  }
  const amount = Math.round(unitPrice * quantity);
  if (!Number.isSafeInteger(amount) || amount < 1) return fail("Invalid payment amount");

  // Only one pending payment per phone per event at a time (blocks spamming)
  const { count, error: pendingError } = await supabaseAdmin
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("event_id", event.id)
    .eq("phone", phone)
    .eq("status", "pending");
  if (pendingError) return fail("Could not check for another pending payment. Try again.", 500);
  if (count) return fail("You already have a payment in progress for this event. Check your phone or wait for its status to update.", 429);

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

  let providerRef: string;
  try {
    ({ providerRef } = await initiatePayment({ id: tx.id, phone, amount, type }));
  } catch (error) {
    const mayHaveStarted =
      error instanceof DarajaInitiationError && error.paymentMayHaveStarted;
    if (!mayHaveStarted) {
      const { error: statusError } = await supabaseAdmin
        .from("transactions")
        .update({ status: "failed" })
        .eq("id", tx.id)
        .eq("status", "pending");
      if (statusError) console.error("Could not mark failed Daraja initiation", tx.id);
      return fail("Could not start the M-Pesa prompt. Please try again.", 502);
    }
    console.error("Daraja initiation result is uncertain", tx.id);
    return fail(
      `We could not confirm whether the M-Pesa prompt was sent. Do not retry. Contact the organizer with reference ${tx.id}.`,
      503
    );
  }

  const { data: linked, error: updateError } = await supabaseAdmin
    .from("transactions")
    .update({ provider_ref: providerRef })
    .eq("id", tx.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (updateError || !linked) {
    console.error("Could not save Daraja checkout reference", tx.id);
    return fail(`The M-Pesa prompt may have been sent, but this order could not be linked safely. Do not retry; contact the organizer with reference ${tx.id}.`, 503);
  }

  return NextResponse.json({
    transactionId: tx.id,
    status: "pending",
    message: "M-Pesa prompt sent. Approve it on your phone; your order completes after payment confirmation.",
  });
}

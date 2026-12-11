import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { normalisePhone, initiatePayment } from "@/lib/payments";
import { DarajaInitiationError } from "@/lib/daraja";
import { isVotingOpen } from "@/lib/payment-rules";
import { hashRecoveryToken } from "@/lib/ticket-recovery-crypto";
import { isValidRecoveryToken, recoveryExpiryIso } from "@/lib/ticket-recovery-rules";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const noStoreJson = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store, private" } });

async function existingTicketCheckout(tokenHash: string, recoveryCode: string) {
  const { data: credential, error: credentialError } = await supabaseAdmin
    .from("ticket_recovery_credentials")
    .select("transaction_id, expires_at, revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (credentialError) return { response: fail("Could not resume this checkout. Try again.", 500) };
  if (!credential) return { response: null };

  if (credential.revoked_at || (credential.expires_at && new Date(credential.expires_at).getTime() <= Date.now())) {
    return { response: fail("This recovery code is no longer active. Start a new purchase.", 410) };
  }

  const { data: transaction, error: transactionError } = await supabaseAdmin
    .from("transactions")
    .select("id, status")
    .eq("id", credential.transaction_id)
    .maybeSingle();
  if (transactionError || !transaction) return { response: fail("Could not resume this checkout. Try again.", 500) };

  return {
    response: noStoreJson({
      transactionId: transaction.id,
      status: transaction.status,
      recoveryCode,
      message: "Continue checking this purchase; no second M-Pesa prompt was created.",
    }),
  };
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("Invalid request");

  const { eventId, type, contestantId } = body;
  const quantity = Number(body.quantity);
  const phone = normalisePhone(String(body.phone ?? ""));
  const recoveryCode = body.recoveryCode;

  if (!phone) return fail("Enter a valid Safaricom number, e.g. 0712345678");
  if (type !== "ticket" && type !== "vote") return fail("Invalid request");
  if (type === "ticket" && !isValidRecoveryToken(recoveryCode)) return fail("Could not create a secure ticket recovery code", 400);
  const max = type === "ticket" ? 10 : 100;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > max) {
    return fail(`Quantity must be between 1 and ${max}`);
  }

  const tokenHash = type === "ticket" ? hashRecoveryToken(recoveryCode) : null;
  if (tokenHash) {
    const existing = await existingTicketCheckout(tokenHash, recoveryCode);
    if (existing.response) return existing.response;
  }

  let recoveryExpiresAt: string | null = null;
  if (type === "ticket") {
    try {
      recoveryExpiresAt = recoveryExpiryIso(process.env.TICKET_RECOVERY_TOKEN_TTL_DAYS);
    } catch (error) {
      console.error("Invalid ticket recovery expiry configuration", error instanceof Error ? error.message : "unknown error");
      return fail("Ticket checkout is temporarily unavailable. Please contact the organizer.", 500);
    }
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
  if (count) {
    if (tokenHash) {
      const existing = await existingTicketCheckout(tokenHash, recoveryCode);
      if (existing.response) return existing.response;
    }
    return fail("You already have a payment in progress for this event. Check your phone or wait for its status to update.", 429);
  }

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
  if (error || !tx) {
    if (error?.code === "23505") {
      if (tokenHash) {
        const existing = await existingTicketCheckout(tokenHash, recoveryCode);
        if (existing.response) return existing.response;
      }
      return fail("You already have a payment in progress for this event. Check its status before trying again.", 429);
    }
    return fail("Could not start payment", 500);
  }

  if (tokenHash) {
    const { error: credentialError } = await supabaseAdmin.from("ticket_recovery_credentials").insert({
      transaction_id: tx.id,
      token_hash: tokenHash,
      expires_at: recoveryExpiresAt,
    });
    if (credentialError) {
      const { error: statusError } = await supabaseAdmin
        .from("transactions")
        .update({ status: "failed" })
        .eq("id", tx.id)
        .eq("status", "pending");
      if (statusError) console.error("Could not close ticket transaction after recovery setup failure", tx.id);

      if (credentialError.code === "23505") {
        const existing = await existingTicketCheckout(tokenHash, recoveryCode);
        if (existing.response) return existing.response;
      }
      console.error("Could not store ticket recovery credential", {
        code: credentialError.code ?? "unknown",
        message: credentialError.message ?? "Unknown database error",
      });
      return fail("Could not prepare secure ticket recovery. No payment prompt was sent.", 500);
    }
  }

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
      if (tokenHash) {
        const { error: revokeError } = await supabaseAdmin
          .from("ticket_recovery_credentials")
          .update({ revoked_at: new Date().toISOString() })
          .eq("transaction_id", tx.id)
          .is("revoked_at", null);
        if (revokeError) console.error("Could not revoke failed checkout recovery credential", tx.id);
      }
      return noStoreJson({
        error: "Could not start the M-Pesa prompt. Please try again.",
        transactionId: tx.id,
        status: "failed",
      }, 502);
    }
    console.error("Daraja initiation result is uncertain", tx.id);
    return noStoreJson({
      error: `We could not confirm whether the M-Pesa prompt was sent. Do not retry payment. Keep your recovery code and check its status.`,
      transactionId: tx.id,
      status: "pending",
      ...(recoveryCode ? { recoveryCode } : {}),
    }, 503);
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
    return noStoreJson({
      error: "The M-Pesa prompt may have been sent, but its status is uncertain. Do not retry payment. Keep your recovery code and check its status.",
      transactionId: tx.id,
      status: "pending",
      ...(recoveryCode ? { recoveryCode } : {}),
    }, 503);
  }

  return noStoreJson({
    transactionId: tx.id,
    status: "pending",
    message: "Daraja accepted the payment request. The transaction is pending confirmation.",
    ...(recoveryCode ? { recoveryCode } : {}),
  });
}

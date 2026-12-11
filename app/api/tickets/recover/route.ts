import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { allowTicketRecoveryAttempt } from "@/lib/ticket-recovery-rate-limit";
import { hashRecoveryToken, recoveryTokenMatches } from "@/lib/ticket-recovery-crypto";
import { isCompleteTicketBundle, isValidRecoveryToken } from "@/lib/ticket-recovery-rules";

const noStoreJson = (body: Record<string, unknown>, status = 200, headers: HeadersInit = {}) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, private", ...headers },
  });

async function readBoundedBody(request: Request, maxBytes: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(body);
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > 1024) {
    return noStoreJson({ error: "Invalid recovery request" }, 413);
  }
  const rawBody = await readBoundedBody(request, 1024);
  if (rawBody === null) return noStoreJson({ error: "Invalid recovery request" }, 413);

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    body = null;
  }
  const recoveryCode =
    body && typeof body === "object" && !Array.isArray(body) && "recoveryCode" in body
      ? (body as { recoveryCode?: unknown }).recoveryCode
      : null;
  const attemptedCode = typeof recoveryCode === "string" ? recoveryCode.slice(0, 256) : "";

  try {
    if (!(await allowTicketRecoveryAttempt(request, attemptedCode))) {
      return noStoreJson({ error: "Too many recovery attempts. Try again later." }, 429, { "Retry-After": "900" });
    }
  } catch (error) {
    const dbError = error as { code?: string; message?: string };
    console.error("Could not apply ticket recovery rate limit", {
      code: dbError.code ?? "unknown",
      message: dbError.message ?? "Unknown rate-limit error",
    });
    return noStoreJson({ error: "Ticket recovery is temporarily unavailable. Try again later." }, 503);
  }

  if (!isValidRecoveryToken(recoveryCode)) {
    return noStoreJson({ error: "Recovery code is invalid or unavailable." }, 404);
  }

  const { data: credential, error: credentialError } = await supabaseAdmin
    .from("ticket_recovery_credentials")
    .select("transaction_id, token_hash, expires_at, revoked_at")
    .eq("token_hash", hashRecoveryToken(recoveryCode))
    .maybeSingle();
  if (credentialError) {
    console.error("Could not look up ticket recovery credential", {
      code: credentialError.code ?? "unknown",
      message: credentialError.message ?? "Unknown database error",
    });
    return noStoreJson({ error: "Ticket recovery is temporarily unavailable. Try again later." }, 503);
  }
  if (
    !credential ||
    !recoveryTokenMatches(recoveryCode, credential.token_hash) ||
    credential.revoked_at ||
    (credential.expires_at && new Date(credential.expires_at).getTime() <= Date.now())
  ) {
    return noStoreJson({ error: "Recovery code is invalid or unavailable." }, 404);
  }

  const { data: transaction, error: transactionError } = await supabaseAdmin
    .from("transactions")
    .select("id, status, type, quantity")
    .eq("id", credential.transaction_id)
    .maybeSingle();
  if (transactionError) {
    console.error("Could not load transaction for ticket recovery", {
      code: transactionError.code ?? "unknown",
      message: transactionError.message ?? "Unknown database error",
    });
    return noStoreJson({ error: "Ticket recovery is temporarily unavailable. Try again later." }, 503);
  }
  if (!transaction || transaction.type !== "ticket") {
    return noStoreJson({ error: "Recovery code is invalid or unavailable." }, 404);
  }
  if (transaction.status === "failed") return noStoreJson({ status: "failed", tickets: [] });
  if (transaction.status !== "completed") {
    return noStoreJson({ status: "pending", tickets: [] }, 202);
  }

  const quantity = Number(transaction.quantity);
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10) {
    console.error("Completed ticket transaction has an invalid quantity", transaction.id);
    return noStoreJson({ status: "processing", tickets: [] }, 202);
  }

  const { data: ticketRows, error: ticketError } = await supabaseAdmin
    .from("tickets")
    .select("id, code")
    .eq("transaction_id", transaction.id)
    .order("id", { ascending: true })
    .limit(quantity + 1);
  if (ticketError) {
    console.error("Could not load recovered ticket records", {
      code: ticketError.code ?? "unknown",
      message: ticketError.message ?? "Unknown database error",
    });
    return noStoreJson({ error: "Ticket details are not available yet." }, 503);
  }

  const codes = (ticketRows ?? []).map((ticket) => ticket.code);
  if (!isCompleteTicketBundle(transaction.status, transaction.type, quantity, codes)) {
    return noStoreJson({ status: "processing", tickets: [] }, 202);
  }

  return noStoreJson({ status: "completed", quantity, tickets: codes });
}

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

async function loadTypeScript(path) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const javascript = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(javascript).toString("base64")}`);
}

const rules = await loadTypeScript("../lib/ticket-recovery-rules.ts");
const crypto = await loadTypeScript("../lib/ticket-recovery-crypto.ts");
const client = await loadTypeScript("../lib/ticket-recovery-client.ts");
const ip = await loadTypeScript("../lib/trusted-client-ip.ts");

test("pending transactions never expose a ticket bundle", () => {
  assert.equal(rules.isCompleteTicketBundle("pending", "ticket", 1, ["ticket-one"]), false);
});

test("completed purchase with one ticket is ready", () => {
  assert.equal(rules.isCompleteTicketBundle("completed", "ticket", 1, ["ticket-one"]), true);
});

test("completed purchase with multiple tickets returns only a complete bundle", () => {
  assert.equal(rules.isCompleteTicketBundle("completed", "ticket", 3, ["ticket-one", "ticket-two", "ticket-three"]), true);
  assert.equal(rules.isCompleteTicketBundle("completed", "ticket", 3, ["ticket-one", "ticket-two"]), false);
  assert.equal(rules.isCompleteTicketBundle("completed", "ticket", 2, ["ticket-one", "ticket-one"]), false);
});

test("delayed callback stays unready until payment and every ticket record are ready", () => {
  assert.equal(rules.isCompleteTicketBundle("pending", "ticket", 2, []), false);
  assert.equal(rules.isCompleteTicketBundle("completed", "ticket", 2, ["ticket-one"]), false);
  assert.equal(rules.isCompleteTicketBundle("completed", "ticket", 2, ["ticket-one", "ticket-two"]), true);
  assert.ok(rules.ticketPollDelayMs(5) > rules.ticketPollDelayMs(0));
  assert.equal(rules.ticketPollDelayMs(100), 60_000);
});

test("failed transactions never return ticket codes", () => {
  assert.equal(rules.isCompleteTicketBundle("failed", "ticket", 1, ["ticket-one"]), false);
});

test("completed transaction without all ticket records remains processing", () => {
  assert.equal(rules.isCompleteTicketBundle("completed", "ticket", 2, []), false);
  assert.equal(rules.isCompleteTicketBundle("completed", "ticket", 2, ["ticket-one"]), false);
  assert.equal(rules.isCompleteTicketBundle("completed", "ticket", 2, ["ticket-one", " "]), false);
});

test("only the holder of the matching recovery code can prove recovery ownership", () => {
  const rightfulCode = Buffer.alloc(32, 17).toString("base64url");
  const otherCustomerCode = Buffer.alloc(32, 18).toString("base64url");
  const storedHash = crypto.hashRecoveryToken(rightfulCode);

  assert.equal(rules.isValidRecoveryToken(rightfulCode), true);
  assert.equal(crypto.recoveryTokenMatches(rightfulCode, storedHash), true);
  assert.equal(crypto.recoveryTokenMatches(otherCustomerCode, storedHash), false);
});

test("browser recovery codes use cryptographic 256-bit tokens", () => {
  const first = client.createRecoveryToken();
  const second = client.createRecoveryToken();
  assert.equal(rules.isValidRecoveryToken(first), true);
  assert.equal(rules.isValidRecoveryToken(second), true);
  assert.notEqual(first, second);
  assert.equal(rules.isValidRecoveryToken(`${first.slice(0, -1)}B`), false);
});

test("recovery rate limiting ignores untrusted IP headers outside Vercel", () => {
  const request = new Request("https://example.test/api/tickets/recover", {
    headers: { "x-forwarded-for": "203.0.113.40" },
  });
  assert.equal(ip.trustedClientIdentity(request, false), "untrusted-source");
  assert.equal(ip.trustedClientIdentity(request, true), "ip:203.0.113.40");

  const spoofedChain = new Request("https://example.test/api/tickets/recover", {
    headers: { "x-forwarded-for": "203.0.113.40, 198.51.100.20" },
  });
  assert.equal(ip.trustedClientIdentity(spoofedChain, true), "vercel-source-unavailable");
});

test("recovery expiry defaults to no expiry and accepts a configured whole-day TTL", () => {
  assert.equal(rules.recoveryExpiryIso(undefined, 0), null);
  assert.equal(rules.recoveryExpiryIso("0", 0), null);
  assert.equal(rules.recoveryExpiryIso("30", 0), "1970-01-31T00:00:00.000Z");
  assert.throws(() => rules.recoveryExpiryIso("1.5", 0));
});

test("rate-limit cleanup rechecks staleness when deleting selected keys", async () => {
  const migration = await readFile(
    new URL("../supabase/migrations/20261209000100_ticket_recovery.sql", import.meta.url),
    "utf8"
  );
  assert.match(
    migration,
    /DELETE FROM public\.ticket_recovery_rate_limits AS old_scope\s+USING stale_scopes\s+WHERE old_scope\.scope_hash = stale_scopes\.scope_hash\s+AND old_scope\.window_started_at < v_now - interval '1 day'/
  );
  assert.match(migration, /ON CONFLICT \(scope_hash\) DO UPDATE SET/);
});

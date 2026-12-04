import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../lib/contestant-rules.ts", import.meta.url), "utf8");
const javascript = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
const rules = await import(`data:text/javascript;base64,${Buffer.from(javascript).toString("base64")}`);
const { matchesImageSignature, nextContestantCode, normalisePhone, supportedImageExtension } = rules;
const { isVotingOpen, matchesConfirmedPayment } = await import(
  `data:text/javascript;base64,${Buffer.from(
    ts.transpileModule(
      await readFile(new URL("../lib/payment-rules.ts", import.meta.url), "utf8"),
      { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }
    ).outputText.replace('from "@/lib/contestant-rules"', `from "data:text/javascript;base64,${Buffer.from(javascript).toString("base64")}"`)
  ).toString("base64")}`
);

test("normalisePhone accepts supported Kenyan mobile formats", () => {
  assert.equal(normalisePhone("0712 345 678"), "254712345678");
  assert.equal(normalisePhone("+254-712-345-678"), "254712345678");
  assert.equal(normalisePhone("254112345678"), "254112345678");
});

test("normalisePhone rejects invalid and non-mobile numbers", () => {
  assert.equal(normalisePhone("071234567"), null);
  assert.equal(normalisePhone("254312345678"), null);
  assert.equal(normalisePhone("hello"), null);
});

test("nextContestantCode returns the first code and advances the highest valid code", () => {
  assert.equal(nextContestantCode([]), "C001");
  assert.equal(nextContestantCode(["C001", "C007", "C003"]), "C008");
  assert.equal(nextContestantCode(["C999"]), "C1000");
});

test("nextContestantCode ignores malformed codes and keeps large numeric codes exact", () => {
  assert.equal(nextContestantCode(["C-900", "X1000", null]), "C001");
  assert.equal(
    nextContestantCode(["C99999999999999999999"]),
    "C100000000000000000000"
  );
});

test("photo validation accepts supported formats only when file signatures match", () => {
  assert.equal(supportedImageExtension("image/jpeg"), "jpg");
  assert.equal(supportedImageExtension("image/svg+xml"), null);
  assert.equal(matchesImageSignature("image/jpeg", Uint8Array.from([0xff, 0xd8, 0xff])), true);
  assert.equal(
    matchesImageSignature("image/png", Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    true
  );
  assert.equal(
    matchesImageSignature("image/webp", Uint8Array.from([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80])),
    true
  );
  assert.equal(matchesImageSignature("image/png", Uint8Array.from([1, 2, 3])), false);
  assert.equal(matchesImageSignature("image/svg+xml", new Uint8Array()), false);
});

test("payment callback matching requires the saved request, amount, phone and receipt", () => {
  const payment = {
    storedCheckoutRequestId: "ws_CO_123",
    callbackCheckoutRequestId: "ws_CO_123",
    expectedAmount: 250,
    callbackAmount: 250,
    expectedPhone: "0712345678",
    callbackPhone: "254712345678",
    receipt: "QWE123ASD9",
  };
  assert.equal(matchesConfirmedPayment(payment), true);
  assert.equal(matchesConfirmedPayment({ ...payment, callbackCheckoutRequestId: "other" }), false);
  assert.equal(matchesConfirmedPayment({ ...payment, callbackAmount: 249 }), false);
  assert.equal(matchesConfirmedPayment({ ...payment, callbackPhone: "254712345679" }), false);
  assert.equal(matchesConfirmedPayment({ ...payment, receipt: "" }), false);
});

test("voting closes at the deadline and treats invalid dates as closed", () => {
  const now = Date.parse("2026-06-01T12:00:00Z");
  assert.equal(isVotingOpen("2026-06-01T12:00:01Z", now), true);
  assert.equal(isVotingOpen("2026-06-01T12:00:00Z", now), false);
  assert.equal(isVotingOpen("not-a-date", now), false);
  assert.equal(isVotingOpen(null, now), false);
});

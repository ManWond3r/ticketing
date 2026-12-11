import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

async function loadDarajaModule() {
  const rulesSource = await readFile(new URL("../lib/contestant-rules.ts", import.meta.url), "utf8");
  const rulesJs = ts.transpileModule(rulesSource, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const rulesUrl = `data:text/javascript;base64,${Buffer.from(rulesJs).toString("base64")}`;
  const source = await readFile(new URL("../lib/daraja.ts", import.meta.url), "utf8");
  const testableSource = source
    .replace(/^import "server-only";\r?\n/m, "")
    .replace('from "@/lib/contestant-rules"', `from "${rulesUrl}"`);
  const javascript = ts.transpileModule(testableSource, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(javascript).toString("base64")}`);
}

const daraja = await loadDarajaModule();

function setSandboxEnvironment() {
  const original = Object.fromEntries(
    [
      "DARAJA_ENV",
      "DARAJA_CONSUMER_KEY",
      "DARAJA_CONSUMER_SECRET",
      "DARAJA_SHORTCODE",
      "DARAJA_PASSKEY",
      "DARAJA_TRANSACTION_TYPE",
      "DARAJA_CALLBACK_URL",
    ].map((key) => [key, process.env[key]])
  );
  Object.assign(process.env, {
    DARAJA_ENV: "sandbox",
    DARAJA_CONSUMER_KEY: "test-key",
    DARAJA_CONSUMER_SECRET: "test-secret",
    DARAJA_SHORTCODE: "174379",
    DARAJA_PASSKEY: "test-passkey",
    DARAJA_TRANSACTION_TYPE: "CustomerPayBillOnline",
    DARAJA_CALLBACK_URL: "https://crown.example/api/payments/daraja/callback",
  });
  return () => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
}

test("Daraja STK Push uses sandbox OAuth and server-derived order details", async () => {
  const restoreEnvironment = setSandboxEnvironment();
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    if (calls.length === 1) {
      return Response.json({ access_token: "sandbox-token", expires_in: "3599" });
    }
    return Response.json({
      ResponseCode: "0",
      CheckoutRequestID: "ws_CO_test_1",
      MerchantRequestID: "merchant_test_1",
    });
  };

  try {
    const result = await daraja.initiateDarajaStkPush({
      transactionId: "order-1234567890",
      phone: "0712345678",
      amount: 265,
      type: "vote",
    });
    assert.equal(result.checkoutRequestId, "ws_CO_test_1");
    assert.equal(calls[0].url, "https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials");
    assert.equal(calls[0].init.headers.Authorization, `Basic ${Buffer.from("test-key:test-secret").toString("base64")}`);
    assert.equal(calls[1].url, "https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest");
    assert.equal(calls[1].init.headers.Authorization, "Bearer sandbox-token");
    const requestBody = JSON.parse(calls[1].init.body);
    assert.equal(requestBody.Amount, 265);
    assert.equal(requestBody.TransactionType, "CustomerPayBillOnline");
    assert.equal(requestBody.PhoneNumber, "254712345678");
    assert.equal(requestBody.AccountReference, "order1234567");
    assert.equal(requestBody.CallBackURL, "https://crown.example/api/payments/daraja/callback");
    assert.equal(requestBody.TransactionDesc, "CrownHub votes");
    assert.match(requestBody.Timestamp, /^\d{14}$/);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment();
  }
});

test("Daraja STK Push supports Till / Buy Goods shortcodes", async () => {
  const restoreEnvironment = setSandboxEnvironment();
  const originalFetch = globalThis.fetch;
  const calls = [];
  process.env.DARAJA_TRANSACTION_TYPE = "CustomerBuyGoodsOnline";
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    if (String(url).includes("oauth")) return Response.json({ access_token: "sandbox-token", expires_in: "3599" });
    return Response.json({ ResponseCode: "0", CheckoutRequestID: "ws_CO_till", MerchantRequestID: "merchant_till" });
  };

  try {
    await daraja.initiateDarajaStkPush({
      transactionId: "order-till-1",
      phone: "254712345678",
      amount: 500,
      type: "ticket",
    });
    const requestBody = JSON.parse(calls.at(-1).init.body);
    assert.equal(requestBody.TransactionType, "CustomerBuyGoodsOnline");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment();
  }
});

test("Daraja query distinguishes confirmed success, failure and pending", async () => {
  const restoreEnvironment = setSandboxEnvironment();
  const originalFetch = globalThis.fetch;
  const results = [
    { ResponseCode: "0", ResultCode: 0, CheckoutRequestID: "co-1" },
    { ResponseCode: "0", ResultCode: 1032, CheckoutRequestID: "co-2" },
    { ResponseCode: "0", CheckoutRequestID: "co-3" },
  ];
  globalThis.fetch = async () => Response.json(results.shift());

  try {
    assert.equal(await daraja.queryDarajaCheckoutStatus("co-1"), "success");
    assert.equal(await daraja.queryDarajaCheckoutStatus("co-2"), "failed");
    assert.equal(await daraja.queryDarajaCheckoutStatus("co-3"), "pending");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment();
  }
});

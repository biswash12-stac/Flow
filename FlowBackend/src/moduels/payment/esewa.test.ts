import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeCallback, esewaConfig, sign, signatureMatches, toAmount } from "./esewa.js";

const SECRET = "8gBm/:&EnhH.1/q";

// sign() was checked live on 2026-12-03: the rc-epay sandbox form accepted its signature (302 to login)
// and rejected a tampered one (400). This test pins the "k=v,k=v" message order it depends on.
test("sign covers signed fields in the given order", () => {
  const fields = { total_amount: "100", transaction_uuid: "abc-123", product_code: "EPAYTEST" };
  const a = sign(fields, "total_amount,transaction_uuid,product_code", SECRET);
  assert.notEqual(a, sign(fields, "transaction_uuid,total_amount,product_code", SECRET));
  assert.notEqual(a, sign({ ...fields, total_amount: "101" }, "total_amount,transaction_uuid,product_code", SECRET));
});

test("callback signature round-trips and rejects tampering", () => {
  const names = "transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names";
  const fields: Record<string, string> = {
    transaction_code: "000AWEO", status: "COMPLETE", total_amount: "1,000.0",
    transaction_uuid: "abc-123", product_code: "EPAYTEST", signed_field_names: names,
  };
  fields.signature = sign(fields, names, SECRET);
  const decoded = decodeCallback(Buffer.from(JSON.stringify(fields)).toString("base64"));
  assert.ok(decoded && signatureMatches(decoded, SECRET));
  assert.equal(signatureMatches({ ...fields, total_amount: "1.0" }, SECRET), false);
  assert.equal(signatureMatches({ ...fields, signature: "short" }, SECRET), false);
  assert.equal(decodeCallback("not base64 json"), null);
  assert.equal(toAmount("1,000.0"), 1000);
});

// Pinned output of base64(HMAC-SHA256) for eSewa's documented message format, so a refactor of sign()
// cannot silently change what eSewa receives. (eSewa's own doc example values do not reproduce with any
// implementation; the live sandbox accepting our forms is the real check.)
test("sign matches a pinned known value", () => {
  const fields = { total_amount: "100", transaction_uuid: "11-201-13", product_code: "EPAYTEST" };
  assert.equal(sign(fields, "total_amount,transaction_uuid,product_code", SECRET), "5DZywcrTKD0gia/rsSMcrRHmJl+4Tbol6S+lWgdJ94E=");
});

test("a callback must sign status, amount, transaction and product", () => {
  const names = "transaction_code,total_amount,transaction_uuid,product_code,signed_field_names"; // no status
  const fields: Record<string, string> = { transaction_code: "X", status: "COMPLETE", total_amount: "100.0", transaction_uuid: "abc-123", product_code: "EPAYTEST", signed_field_names: names };
  fields.signature = sign(fields, names, SECRET);
  assert.equal(signatureMatches(fields, SECRET), false);
});

test("sandbox and production eSewa settings stay apart", () => {
  const sandbox = esewaConfig({});
  assert.equal(sandbox.environment, "sandbox");
  assert.match(sandbox.formUrl, /^https:\/\/rc-epay\.esewa\.com\.np\//);
  assert.equal(sandbox.productCode, "EPAYTEST");

  const prod = { ESEWA_ENVIRONMENT: "production", ESEWA_PRODUCT_CODE: "NP-ES-FLOW", ESEWA_SECRET_KEY: "real-secret-value" };
  const live = esewaConfig(prod);
  assert.equal(live.formUrl, "https://epay.esewa.com.np/api/epay/main/v2/form");
  assert.equal(live.statusUrl, "https://esewa.com.np/api/epay/transaction/status/");

  assert.throws(() => esewaConfig({ ESEWA_ENVIRONMENT: "production" }), /required in production/);
  assert.throws(() => esewaConfig({ ...prod, ESEWA_SECRET_KEY: "8gBm/:&EnhH.1/q" }), /test credentials/);
  assert.throws(() => esewaConfig({ ...prod, ESEWA_PRODUCT_CODE: "EPAYTEST" }), /test credentials/);
  assert.throws(() => esewaConfig({ ...prod, ESEWA_FORM_URL: "https://rc-epay.esewa.com.np/api/epay/main/v2/form" }), /live https address/);
  assert.throws(() => esewaConfig({ ...prod, ESEWA_STATUS_URL: "https://evil.example/status/" }), /live https address/);
  assert.throws(() => esewaConfig({ ESEWA_ENVIRONMENT: "prod" }), /must be "sandbox" or "production"/);
});

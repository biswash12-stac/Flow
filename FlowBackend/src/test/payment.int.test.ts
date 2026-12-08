// The harness sets test env vars, so it must load before anything that reads config/env.
import { api, esewaStatus, newUser } from "./harness.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { env } from "../config/env.js";
import { sign } from "../moduels/payment/esewa.js";
import { Payment } from "../moduels/payment/payment.model.js";
import { Subscription } from "../moduels/subscription/subscription.model.js";
import { User } from "../moduels/auth/auth.model.js";

async function fetchInit(token: string, key: string) {
  const res = await api("POST", "/payments/initiate", { token, headers: { "idempotency-key": key } });
  return { ...res, key };
}

/** A success callback exactly as eSewa would sign it. */
const callback = (key: string, amount: string, extra: Record<string, string> = {}) => {
  const fields: Record<string, string> = {
    transaction_code: "000TEST", status: "COMPLETE", total_amount: amount, transaction_uuid: key,
    product_code: env.ESEWA_PRODUCT_CODE, signed_field_names: "transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names", ...extra,
  };
  fields.signature = sign(fields, fields.signed_field_names!, env.ESEWA_SECRET_KEY);
  return Buffer.from(JSON.stringify(fields)).toString("base64");
};

test("verified payment grants Premium once; replays do nothing more", async () => {
  const u = await newUser();
  const init = await fetchInit(u.token, randomUUID());
  assert.equal(init.status, 201);
  assert.equal(init.body.data.payment.amount, 100);
  assert.equal(init.body.data.esewa.fields.total_amount, "100");

  esewaStatus.set(init.key, { status: "COMPLETE", ref_id: "REF123" });
  const v1 = await api("POST", "/payments/verify", { token: u.token, body: { data: callback(init.key, "100.0") } });
  assert.equal(v1.status, 200);
  assert.equal(v1.body.data.status, "COMPLETE");
  assert.equal(v1.body.data.refId, "REF123");
  const me = (await api("GET", "/auth/me", { token: u.token })).body.data;
  assert.equal(me.plan, "pro");
  const firstExpiry = me.planExpiresAt;

  const v2 = await api("POST", "/payments/verify", { token: u.token, body: { data: callback(init.key, "100.0") } });
  assert.equal(v2.body.data.status, "COMPLETE");
  assert.equal((await api("GET", "/auth/me", { token: u.token })).body.data.planExpiresAt, firstExpiry);
  // Already Premium: a new checkout is refused.
  assert.equal((await fetchInit(u.token, randomUUID())).status, 409);
});

test("a signed callback is not enough: eSewa must confirm COMPLETE", async () => {
  const u = await newUser();
  const init = await fetchInit(u.token, randomUUID());
  esewaStatus.set(init.key, { status: "PENDING" });
  let v = await api("POST", "/payments/verify", { token: u.token, body: { data: callback(init.key, "100") } });
  assert.equal(v.body.data.status, "PENDING");
  assert.equal((await api("GET", "/auth/me", { token: u.token })).body.data.plan, "free");

  esewaStatus.set(init.key, "down");
  v = await api("POST", "/payments/verify", { token: u.token, body: { data: callback(init.key, "100") } });
  assert.equal(v.status, 400);
  assert.equal((await Payment.findOne({ idempotencyKey: init.key }))!.status, "PENDING");

  esewaStatus.set(init.key, { status: "NOT_FOUND" });
  v = await api("POST", "/payments/verify", { token: u.token, body: { data: callback(init.key, "100") } });
  assert.equal(v.body.data.status, "FAILED");
  assert.equal((await api("GET", "/auth/me", { token: u.token })).body.data.plan, "free");
});

test("tampered, wrong-amount and other-user callbacks are rejected", async () => {
  const u = await newUser();
  const other = await newUser();
  const init = await fetchInit(u.token, randomUUID());
  esewaStatus.set(init.key, { status: "COMPLETE", ref_id: "X" });

  const good = JSON.parse(Buffer.from(callback(init.key, "100"), "base64").toString());
  const tampered = Buffer.from(JSON.stringify({ ...good, total_amount: "1" })).toString("base64");
  assert.equal((await api("POST", "/payments/verify", { token: u.token, body: { data: tampered } })).status, 400);
  assert.equal((await api("POST", "/payments/verify", { token: u.token, body: { data: callback(init.key, "1") } })).status, 400);
  assert.equal((await api("POST", "/payments/verify", { token: other.token, body: { data: callback(init.key, "100") } })).status, 404);
  assert.equal((await api("POST", "/payments/verify", { token: u.token, body: { data: "not-base64-json" } })).status, 400);
  assert.equal((await Payment.findOne({ idempotencyKey: init.key }))!.status, "PENDING");
});

test("failure page: cancelled checkout is confirmed with eSewa and grants nothing", async () => {
  const u = await newUser();
  const init = await fetchInit(u.token, randomUUID());
  // eSewa has no record: the user backed out.
  const c = await api("POST", "/payments/check", { token: u.token, body: { transactionUuid: init.key } });
  assert.equal(c.body.data.status, "CANCELED");
  assert.equal((await api("GET", "/auth/me", { token: u.token })).body.data.plan, "free");
  // The same key cannot be reused for a new checkout.
  assert.equal((await fetchInit(u.token, init.key)).status, 409);
});

test("failure page never cancels a payment eSewa says is complete", async () => {
  const u = await newUser();
  const init = await fetchInit(u.token, randomUUID());
  esewaStatus.set(init.key, { status: "COMPLETE", ref_id: "LATE" });
  const c = await api("POST", "/payments/check", { token: u.token, body: { transactionUuid: init.key } });
  assert.equal(c.body.data.status, "COMPLETE");
  assert.equal((await api("GET", "/auth/me", { token: u.token })).body.data.plan, "pro");
});

test("checkout uses the server price and stores the duration bought", async () => {
  const u = await newUser();
  const init = await fetchInit(u.token, randomUUID());
  const p = await Payment.findOne({ idempotencyKey: init.key });
  assert.equal(p!.amount, 100);
  assert.equal(p!.durationDays, 30);
  // Same key again (double click): same payment, not a second one.
  const again = await fetchInit(u.token, init.key);
  assert.equal(again.body.data.payment._id, String(p!._id));
  assert.equal(await Payment.countDocuments({ owner: u.id }), 1);
});

test("a new checkout first settles an earlier one eSewa says was paid", async () => {
  const u = await newUser();
  const first = await fetchInit(u.token, randomUUID());
  esewaStatus.set(first.key, { status: "COMPLETE", ref_id: "REF-LOST-REDIRECT" });
  // The user never reached the success page and clicks Pay again: no second payment, Premium from the first.
  const again = await fetchInit(u.token, randomUUID());
  assert.equal(again.status, 409);
  assert.match(again.body.error.message, /already have Premium/);
  const me = await api("GET", "/auth/me", { token: u.token });
  assert.equal(me.body.data.plan, "pro");
  const stored = await Payment.findOne({ idempotencyKey: first.key });
  assert.equal(stored?.status, "COMPLETE");
  assert.equal(stored?.refId, "REF-LOST-REDIRECT");
  assert.equal(await Payment.countDocuments({ owner: stored?.owner }), 1);
});

test("a new checkout still starts when the earlier one is unpaid or eSewa is down", async () => {
  const u = await newUser();
  const a = await fetchInit(u.token, randomUUID()); // eSewa mock: NOT_FOUND
  const b = await fetchInit(u.token, randomUUID());
  esewaStatus.set(b.key, "down");
  const c = await fetchInit(u.token, randomUUID());
  assert.equal(c.status, 201);
  assert.notEqual(c.body.data.esewa.fields.transaction_uuid, a.key);
  assert.equal((await Payment.findOne({ idempotencyKey: a.key }))?.status, "PENDING");
});

const DAY = 86_400_000;
const plan = async (token: string) => (await api("GET", "/auth/me", { token })).body.data;

test("crash repair: a COMPLETE payment without Premium is granted once on the next check", async () => {
  await Subscription.init(); // make sure the one-grant-per-payment index exists
  const u = await newUser();
  const key = randomUUID();
  // State a crash between "payment complete" and "grant Premium" would leave behind.
  const p = await Payment.create({ owner: u.id, idempotencyKey: key, amount: 100, durationDays: 30, status: "COMPLETE", refId: "R1" });
  assert.equal((await plan(u.token)).plan, "free");

  // Two repairs racing each other still grant exactly once.
  const [a, b] = await Promise.all([
    api("POST", "/payments/check", { token: u.token, body: { transactionUuid: key } }),
    api("POST", "/payments/verify", { token: u.token, body: { data: callback(key, "100.0") } }),
  ]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(await Subscription.countDocuments({ payment: p._id }), 1);
  const me = await plan(u.token);
  assert.equal(me.plan, "pro");
  const expiry = Date.parse(me.planExpiresAt);
  assert.ok(Math.abs(expiry - (Date.now() + 30 * DAY)) < 60_000);

  await api("POST", "/payments/check", { token: u.token, body: { transactionUuid: key } });
  assert.equal(await Subscription.countDocuments({ payment: p._id }), 1);
  assert.equal(Date.parse((await plan(u.token)).planExpiresAt), expiry);
});

test("crash repair: a grant the user record missed is applied; a revoked one is not", async () => {
  const u = await newUser();
  const key = randomUUID();
  const p = await Payment.create({ owner: u.id, idempotencyKey: key, amount: 100, durationDays: 30, status: "COMPLETE" });
  const expiresAt = new Date(Date.now() + 30 * DAY);
  await Subscription.create({ user: u.id, plan: "pro", startsAt: new Date(), expiresAt, source: "payment", payment: p._id });
  await api("POST", "/payments/check", { token: u.token, body: { transactionUuid: key } });
  assert.equal(Date.parse((await plan(u.token)).planExpiresAt), expiresAt.getTime());

  // Admin ended that Premium: checking again must not bring it back.
  await Subscription.updateOne({ payment: p._id }, { revokedAt: new Date() });
  await User.updateOne({ _id: u.id }, { plan: "free", planExpiresAt: null });
  await api("POST", "/payments/check", { token: u.token, body: { transactionUuid: key } });
  assert.equal((await plan(u.token)).plan, "free");
});

test("a new checkout repairs a paid payment instead of charging again", async () => {
  const u = await newUser();
  await Payment.create({ owner: u.id, idempotencyKey: randomUUID(), amount: 100, durationDays: 30, status: "COMPLETE" });
  assert.equal((await fetchInit(u.token, randomUUID())).status, 409); // "You already have Premium"
  assert.equal((await plan(u.token)).plan, "pro");
  assert.equal(await Payment.countDocuments({ owner: u.id }), 1);
});

test("eSewa's status reply must be about this payment", async () => {
  const u = await newUser();
  const wrongAmount = await fetchInit(u.token, randomUUID());
  esewaStatus.set(wrongAmount.key, { status: "COMPLETE", ref_id: "R", total_amount: 1 });
  const r1 = await api("POST", "/payments/verify", { token: u.token, body: { data: callback(wrongAmount.key, "100.0") } });
  assert.equal(r1.status, 400);

  const wrongTxn = await fetchInit(u.token, randomUUID());
  esewaStatus.set(wrongTxn.key, { status: "COMPLETE", ref_id: "R", transaction_uuid: "someone-else" });
  assert.equal((await api("POST", "/payments/check", { token: u.token, body: { transactionUuid: wrongTxn.key } })).status, 400);

  assert.equal((await plan(u.token)).plan, "free");
  assert.equal(await Payment.countDocuments({ owner: u.id, status: "PENDING" }), 2);
});

test("payment actions are rate limited per user", async () => {
  const u = await newUser();
  const key = randomUUID();
  const statuses: number[] = [];
  for (let i = 0; i < 31; i++) statuses.push((await api("POST", "/payments/check", { token: u.token, body: { transactionUuid: key } })).status);
  assert.deepEqual([...new Set(statuses.slice(0, 30))], [404]);
  assert.equal(statuses[30], 429);
  // Another user is not affected.
  const other = await newUser();
  assert.equal((await api("POST", "/payments/check", { token: other.token, body: { transactionUuid: key } })).status, 404);
});

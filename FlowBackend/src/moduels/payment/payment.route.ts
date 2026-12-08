import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { Types } from "mongoose";
import { z } from "zod";
import { env } from "../../config/env.js";
import { authMiddleware, type AuthRequest } from "../../middleware/authMiddleware.js";
import { BadRequestError, ConflictError, NotFoundError } from "../../utils/error.js";
import { parse } from "../../utils/validate.js";
import { effectivePlan, getPlanSettings, grantForPayment } from "../../utils/entitlements.js";
import { audit } from "../audit/audit.model.js";
import { User } from "../auth/auth.model.js";
import { decodeCallback, sign, signatureMatches, toAmount } from "./esewa.js";
import { Payment, type PaymentStatus } from "./payment.model.js";

type PaymentDoc = NonNullable<Awaited<ReturnType<typeof Payment.findOne>>>;

const router = Router();
router.use(authMiddleware);

// Each checkout, verify or check calls eSewa; cap them per user (after auth, so the key is the user).
const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => (req as AuthRequest).userId!,
  handler: (_req, res) => {
    res.status(429).json({ error: { message: "Too many payment attempts, try again in 15 minutes", code: 429 } });
  },
});
router.post("/{*any}", paymentLimiter);

const SIGNED = "total_amount,transaction_uuid,product_code";
const keySchema = z.string().regex(/^[A-Za-z0-9-]{16,64}$/, "Idempotency-Key header must be 16-64 letters, digits or dashes");

type PaymentRef = { amount: number; idempotencyKey: string };
const me = (req: AuthRequest) => new Types.ObjectId(req.userId);

const esewaForm = (p: PaymentRef) => {
  const fields: Record<string, string> = {
    amount: String(p.amount),
    tax_amount: "0",
    total_amount: String(p.amount),
    transaction_uuid: p.idempotencyKey,
    product_code: env.ESEWA_PRODUCT_CODE,
    product_service_charge: "0",
    product_delivery_charge: "0",
    success_url: `${env.CLIENT_URL}/payment/success`,
    failure_url: `${env.CLIENT_URL}/payment/failure`,
    signed_field_names: SIGNED,
  };
  fields.signature = sign(fields, SIGNED, env.ESEWA_SECRET_KEY);
  return { url: env.ESEWA_FORM_URL, fields };
};

// Step 1: create (or replay) a pending payment for the Pro plan and return the signed eSewa form.
router.post("/initiate", async (req: AuthRequest, res) => {
  const key = parse(keySchema, req.get("Idempotency-Key"));

  const existing = await Payment.findOne({ idempotencyKey: key });
  if (existing) {
    if (String(existing.owner) !== req.userId) throw new ConflictError("Idempotency-Key already used");
    if (existing.status !== "PENDING") throw new ConflictError(`Payment already ${existing.status.toLowerCase()}`);
    return res.json({ data: { payment: existing, esewa: esewaForm(existing) } });
  }

  // An earlier checkout may have been paid even though the user never got back to the success
  // page. Settle those with eSewa first, so nobody pays twice. eSewa being unreachable never blocks a new checkout.
  const earlier = await Payment.find({ owner: me(req), status: "PENDING" }).sort({ createdAt: -1 }).limit(5);
  await Promise.all(earlier.map(async (p) => {
    const esewa = await askEsewa(p).catch(() => null);
    if (esewa?.status === "COMPLETE") await settle(req, p, esewa, "success");
  }));
  // And repair recent paid ones a crash left without Premium, rather than charging again.
  const paid = await Payment.find({ owner: me(req), status: "COMPLETE" }).sort({ createdAt: -1 }).limit(5);
  for (const p of paid) await ensureGranted(p);

  const user = await User.findById(req.userId);
  if (effectivePlan(user) === "pro") throw new ConflictError("You already have Premium");

  let payment;
  try {
    // Price and duration come from the server's plan settings, never from the client.
    const plan = await getPlanSettings();
    payment = await Payment.create({ owner: me(req), idempotencyKey: key, amount: plan.proPrice, durationDays: plan.proDurationDays });
  } catch (err: any) {
    if (err?.code !== 11000) throw err;
    // Two concurrent requests with the same key: the loser returns the winner's payment.
    payment = await Payment.findOne({ idempotencyKey: key, owner: me(req) });
    if (!payment) throw new ConflictError("Idempotency-Key already used");
  }
  res.status(201).json({ data: { payment, esewa: esewaForm(payment) } });
});

const askEsewa = async (p: PaymentRef) => {
  const url = new URL(env.ESEWA_STATUS_URL);
  url.search = new URLSearchParams({
    product_code: env.ESEWA_PRODUCT_CODE,
    total_amount: String(p.amount),
    transaction_uuid: p.idempotencyKey,
  }).toString();
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new BadRequestError("Could not reach eSewa to confirm the payment, try again");
  }
  if (!res.ok) throw new BadRequestError("Could not reach eSewa to confirm the payment, try again");
  const body = (await res.json()) as { status?: string; ref_id?: string | null; transaction_uuid?: unknown; total_amount?: unknown; product_code?: unknown };
  // A reply about another transaction must never settle this one. A COMPLETE reply must name all three.
  const checks: [unknown, boolean][] = [
    [body.transaction_uuid, String(body.transaction_uuid) === p.idempotencyKey],
    [body.product_code, body.product_code === env.ESEWA_PRODUCT_CODE],
    [body.total_amount, toAmount(String(body.total_amount)) === p.amount],
  ];
  if (checks.some(([v, ok]) => (v != null || body.status === "COMPLETE") && !ok)) {
    throw new BadRequestError("eSewa's status reply does not match this payment");
  }
  return body;
};

/**
 * Maps eSewa's server-side status to ours. null = not final yet, leave PENDING.
 * NOT_FOUND means eSewa never received a payment: a cancel when the user came back from the
 * failure page, a failure when a signed success callback claimed otherwise.
 */
const outcome = (esewaStatus: string | undefined, via: "success" | "failure"): PaymentStatus | null => {
  if (esewaStatus === "COMPLETE") return "COMPLETE";
  if (!esewaStatus || esewaStatus === "PENDING" || esewaStatus === "AMBIGUOUS") return null;
  if (esewaStatus === "CANCELED" || (esewaStatus === "NOT_FOUND" && via === "failure")) return "CANCELED";
  return "FAILED"; // NOT_FOUND after a success callback, FULL_REFUND, PARTIAL_REFUND, anything unknown
};

/** Premium for a COMPLETE payment; idempotent, so it also repairs one a crash left without a grant. */
const ensureGranted = async (p: PaymentDoc) =>
  grantForPayment(String(p.owner), p._id, p.durationDays ?? (await getPlanSettings()).proDurationDays);

/** Only the request that flips PENDING -> final applies side effects, so repeats never grant twice. */
const settle = async (req: AuthRequest, payment: PaymentDoc, esewa: { status?: string; ref_id?: string | null }, via: "success" | "failure", callbackRef = "") => {
  const next = outcome(esewa.status, via);
  if (!next) return payment;
  const updated = await Payment.findOneAndUpdate(
    { _id: payment._id, status: "PENDING" },
    { status: next, refId: esewa.ref_id ?? callbackRef, providerStatus: esewa.status ?? "" },
    { returnDocument: "after" },
  );
  if (!updated) return (await Payment.findById(payment._id))!;
  if (next === "COMPLETE") await ensureGranted(updated);
  await audit(req.userId!, `payment.${next.toLowerCase()}`, req.userId!, { payment: updated._id, amount: updated.amount, esewaStatus: esewa.status });
  return updated;
};

// Step 2a: eSewa redirected to success_url with ?data=. Verify signature, amount and (server-to-server) status.
// Idempotent: verifying the same transaction twice never upgrades or charges twice.
router.post("/verify", async (req: AuthRequest, res) => {
  const { data } = parse(z.object({ data: z.string().min(1).max(4000) }), req.body);
  const cb = decodeCallback(data);
  if (!cb || !signatureMatches(cb, env.ESEWA_SECRET_KEY)) throw new BadRequestError("Invalid eSewa response signature");

  const payment = await Payment.findOne({ idempotencyKey: String(cb.transaction_uuid), owner: me(req) });
  if (!payment) throw new NotFoundError("Payment not found");
  if (payment.status === "COMPLETE") await ensureGranted(payment);
  if (payment.status !== "PENDING") return res.json({ data: payment });

  if (cb.product_code !== env.ESEWA_PRODUCT_CODE || toAmount(cb.total_amount) !== payment.amount) {
    throw new BadRequestError("Payment amount or product does not match");
  }

  // The redirect alone can be replayed or forged; ask eSewa directly before granting anything.
  res.json({ data: await settle(req, payment, await askEsewa(payment), "success", cb.transaction_code ?? "") });
});

// Step 2b: eSewa sent the user to failure_url (no signed data). Ask eSewa what happened to this attempt.
// Acts only on the caller's own payment with this key, so old pending payments are never touched.
router.post("/check", async (req: AuthRequest, res) => {
  const key = parse(z.object({ transactionUuid: keySchema }), req.body).transactionUuid;
  const payment = await Payment.findOne({ idempotencyKey: key, owner: me(req) });
  if (!payment) throw new NotFoundError("Payment not found");
  if (payment.status === "COMPLETE") await ensureGranted(payment);
  if (payment.status !== "PENDING") return res.json({ data: payment });
  res.json({ data: await settle(req, payment, await askEsewa(payment), "failure") });
});

// Price and duration for the upgrade page. The server still decides the real amount at checkout.
router.get("/plan", async (_req, res) => {
  const s = await getPlanSettings();
  res.json({ data: { price: s.proPrice, durationDays: s.proDurationDays, freeMaxSubjects: s.freeMaxSubjects } });
});

router.get("/", async (req: AuthRequest, res) => {
  res.json({ data: await Payment.find({ owner: me(req) }).sort({ createdAt: -1 }).limit(50) });
});

export default router;

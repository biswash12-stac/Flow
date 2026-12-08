import mongoose, { Schema } from "mongoose";

export const PAYMENT_STATUSES = ["PENDING", "COMPLETE", "FAILED", "CANCELED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

const paymentSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // Client-generated Idempotency-Key; also sent to eSewa as transaction_uuid. Unique, so a
    // retried "Pay" click reuses the same payment instead of creating a second one.
    idempotencyKey: { type: String, required: true, unique: true },
    amount: { type: Number, required: true },
    plan: { type: String, enum: ["pro"], default: "pro" },
    status: { type: String, enum: PAYMENT_STATUSES, default: "PENDING" },
    refId: { type: String, default: "" }, // eSewa transaction_code / ref_id
    // Premium days bought at the price shown when the payment started; null on payments made before this field existed.
    durationDays: { type: Number, default: null },
    // eSewa's status when it was not COMPLETE (e.g. NOT_FOUND, CANCELED), for the admin view.
    providerStatus: { type: String, default: "" },
  },
  { timestamps: true },
);
paymentSchema.index({ owner: 1, createdAt: -1 });

export const Payment = mongoose.model("Payment", paymentSchema);

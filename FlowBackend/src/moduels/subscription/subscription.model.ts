import mongoose, { Schema } from "mongoose";

// History of every Premium grant; the user's current state lives on User.plan / planExpiresAt.
const subscriptionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    plan: { type: String, enum: ["pro"], required: true },
    startsAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    source: { type: String, enum: ["payment", "admin"], required: true },
    payment: { type: Schema.Types.ObjectId, ref: "Payment", default: null },
    grantedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    // Set when an admin ends a subscription early.
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// One payment buys exactly one grant, even if a repeat or a crash repair races the first one.
subscriptionSchema.index({ payment: 1 }, { unique: true, partialFilterExpression: { payment: { $type: "objectId" } } });

export const Subscription = mongoose.model("Subscription", subscriptionSchema);

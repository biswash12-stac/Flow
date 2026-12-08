import mongoose, { Schema, type Types } from "mongoose";

// Important administrative and payment events. Never holds private student content.
const auditLogSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: "User", default: null }, // null = system
    action: { type: String, required: true },
    target: { type: Schema.Types.ObjectId, ref: "User", default: null },
    details: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
auditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model("AuditLog", auditLogSchema);

export const audit = (actor: string | Types.ObjectId | null, action: string, target: string | Types.ObjectId | null, details: Record<string, unknown> = {}) =>
  AuditLog.create({ actor, action, target, details });

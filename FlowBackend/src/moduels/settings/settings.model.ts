import mongoose, { Schema } from "mongoose";

// Admin-editable plan settings, one document. Until an admin saves, env defaults apply and nothing is stored.
const planSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "plans" },
    proPrice: { type: Number, required: true, min: 1, max: 100_000 },
    proDurationDays: { type: Number, required: true, min: 1, max: 366 },
    freeMaxSubjects: { type: Number, required: true, min: 1, max: 100 },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

export const PlanSettings = mongoose.model("PlanSettings", planSettingsSchema);

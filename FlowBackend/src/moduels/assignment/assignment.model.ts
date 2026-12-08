import { isOverdue } from "../../utils/dates.js";
import mongoose, { Schema } from "mongoose";

export const ASSIGNMENT_STATUSES = ["pending", "in-progress", "done"] as const;

const assignmentSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    subject: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    // Topic or instructions as plain text; a reference URL is optional.
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    link: { type: String, trim: true, maxlength: 2000, default: "" },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: ASSIGNMENT_STATUSES, default: "pending" },
  },
  { timestamps: true, toJSON: { virtuals: true } },
);
assignmentSchema.index({ owner: 1, dueDate: 1 });
assignmentSchema.index({ owner: 1, status: 1 });
assignmentSchema.index({ owner: 1, subject: 1 });

// FR-4.3: overdue is computed on read, never stored.
assignmentSchema.virtual("overdue").get(function () {
  return isOverdue(this.dueDate, this.status === "done");
});

export const Assignment = mongoose.model("Assignment", assignmentSchema);

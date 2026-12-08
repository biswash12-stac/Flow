import { isOverdue } from "../../utils/dates.js";
import mongoose, { Schema } from "mongoose";
import { ASSIGNMENT_STATUSES } from "../assignment/assignment.model.js";

type Status = (typeof ASSIGNMENT_STATUSES)[number];

/** All questions done = completed, some = in progress, none = pending. Without questions the stored status stands. */
export const labStatus = (questions: { done?: boolean | null }[], stored: Status | string): Status => {
  if (!questions.length) return (stored as Status) ?? "pending";
  const done = questions.filter((q) => q.done).length;
  return done === questions.length ? "done" : done ? "in-progress" : "pending";
};

// "Unlimited" questions for students; the cap only keeps one document well under MongoDB's 16 MB limit.
export const MAX_QUESTIONS = 1000;

const questionSchema = new Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    notes: { type: String, trim: true, maxlength: 2000, default: "" },
    link: { type: String, trim: true, maxlength: 2000, default: "" },
    done: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const labReportSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    subject: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    // The lab's topic or instructions, e.g. "Object-oriented programming in Java". Optional; older labs have none.
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    link: { type: String, trim: true, maxlength: 2000, default: "" },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: ASSIGNMENT_STATUSES, default: "pending" },
    questions: { type: [questionSchema], default: [] },
  },
  {
    timestamps: true,
    // A lab with questions reports the status its questions imply, so older stored values never contradict progress.
    toJSON: { virtuals: true, transform: (_doc, ret) => ({ ...ret, status: labStatus(ret.questions ?? [], ret.status) }) },
  },
);
labReportSchema.index({ owner: 1, dueDate: 1 });
labReportSchema.index({ owner: 1, subject: 1 });

labReportSchema.virtual("overdue").get(function () {
  return isOverdue(this.dueDate, labStatus(this.questions, this.status) === "done");
});

// Progress is derived from the questions, never stored.
labReportSchema.virtual("progress").get(function () {
  const total = this.questions.length;
  const done = this.questions.filter((q) => q.done).length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
});

export const LabReport = mongoose.model("LabReport", labReportSchema);

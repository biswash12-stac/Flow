import mongoose, { Schema } from "mongoose";

export const GOAL_STATUSES = ["active", "completed", "abandoned"] as const;
// What the goal is about; older goals without one read as "other".
export const GOAL_CATEGORIES = ["savings", "study", "skill", "fitness", "reading", "other"] as const;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const goalSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: GOAL_CATEGORIES, default: "other" },
    // null for goals that are simply done or not (a skill, one book): no number to reach.
    targetValue: { type: Number, min: 0.01, default: null },
    currentValue: { type: Number, default: 0, min: 0 },
    unit: { type: String, trim: true, maxlength: 20, default: "" },
    deadline: { type: Date, required: true },
    status: { type: String, enum: GOAL_STATUSES, default: "active" },
  },
  { timestamps: true, toJSON: { virtuals: true } },
);
goalSchema.index({ owner: 1, status: 1 });

// FR-5.3: percent complete and "nearing deadline" are computed, not stored.
export const goalPercent = (g: { currentValue: number; targetValue?: number | null; status: string }) =>
  g.targetValue ? Math.min(100, Math.round((g.currentValue / g.targetValue) * 100)) : g.status === "completed" ? 100 : 0;
goalSchema.virtual("percent").get(function () {
  return goalPercent(this);
});
goalSchema.virtual("nearingDeadline").get(function () {
  const left = this.deadline.getTime() - Date.now();
  return this.status === "active" && left >= 0 && left <= WEEK_MS;
});

export const Goal = mongoose.model("Goal", goalSchema);

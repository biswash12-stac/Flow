import mongoose, { Schema } from "mongoose";

export const WORKOUT_TYPES = ["running", "walking", "cycling", "gym", "yoga", "swimming", "sports", "other"] as const;

const workoutSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: WORKOUT_TYPES, required: true },
    duration: { type: Number, required: true, min: 1 }, // minutes
    metrics: {
      distanceKm: { type: Number, min: 0 },
      reps: { type: Number, min: 0 },
      sets: { type: Number, min: 0 },
      weightKg: { type: Number, min: 0 },
    },
    notes: { type: String, trim: true, maxlength: 500, default: "" },
    date: { type: Date, required: true },
  },
  { timestamps: true },
);
workoutSchema.index({ owner: 1, date: -1 });

export const Workout = mongoose.model("Workout", workoutSchema);

// One weekly target per user; either field may be left unset.
const fitnessGoalSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    weeklyMinutes: { type: Number, min: 0, max: 10_080, default: null },
    weeklySessions: { type: Number, min: 0, max: 100, default: null },
  },
  { timestamps: true },
);
export const FitnessGoal = mongoose.model("FitnessGoal", fitnessGoalSchema);

// Optional body-weight log. Plain records only, no health calculations.
const weightEntrySchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    weightKg: { type: Number, required: true, min: 1, max: 500 },
    date: { type: Date, required: true },
    notes: { type: String, trim: true, maxlength: 200, default: "" },
  },
  { timestamps: true },
);
weightEntrySchema.index({ owner: 1, date: -1 });
export const WeightEntry = mongoose.model("WeightEntry", weightEntrySchema);

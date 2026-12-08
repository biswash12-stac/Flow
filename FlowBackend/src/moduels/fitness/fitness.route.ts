import { estimateKcal, MET, weightFor } from "../../utils/calories.js";
import { DAY_MS, localToday, mondayOf } from "../../utils/dates.js";
import { requireFeature } from "../../utils/entitlements.js";
import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { authMiddleware, type AuthRequest } from "../../middleware/authMiddleware.js";
import { crudRouter } from "../../utils/crud.js";
import { dateRange, parse } from "../../utils/validate.js";
import { FitnessGoal, WeightEntry, Workout, WORKOUT_TYPES } from "./fitness.model.js";

const metric = z.coerce.number().min(0).max(100_000).optional();

const workoutSchema = z.object({
  type: z.enum(WORKOUT_TYPES),
  duration: z.coerce.number().int().min(1).max(1440),
  metrics: z.object({ distanceKm: metric, reps: metric, sets: metric, weightKg: metric }).optional(),
  notes: z.string().trim().max(500).optional(),
  date: z.coerce.date(),
});

const filter = (q: AuthRequest["query"]) => ({
  ...dateRange("date", q.startDate, q.endDate),
  ...(q.type ? { type: String(q.type) } : {}),
});

// null clears a target; a number sets it.
const goalSchema = z.object({
  weeklyMinutes: z.coerce.number().int().min(1).max(10_080).nullable().optional(),
  weeklySessions: z.coerce.number().int().min(1).max(100).nullable().optional(),
});

const percent = (value: number, target: number | null | undefined) => (target ? Math.min(100, Math.round((value / target) * 100)) : null);

const router = Router();

router.get("/goal", authMiddleware, async (req: AuthRequest, res) => {
  const g = await FitnessGoal.findOne({ owner: req.userId! });
  res.json({ data: { weeklyMinutes: g?.weeklyMinutes ?? null, weeklySessions: g?.weeklySessions ?? null } });
});

router.put("/goal", authMiddleware, async (req: AuthRequest, res) => {
  const body = parse(goalSchema, req.body);
  const g = await FitnessGoal.findOneAndUpdate({ owner: req.userId! }, { $set: body }, { upsert: true, returnDocument: "after", runValidators: true });
  res.json({ data: { weeklyMinutes: g.weeklyMinutes ?? null, weeklySessions: g.weeklySessions ?? null } });
});

// Weekly progress for the last ?weeks=N Monday-to-Sunday local weeks, newest last.
router.get("/weekly", authMiddleware, async (req: AuthRequest, res) => {
  const weeks = parse(z.coerce.number().int().min(1).max(26).default(8), req.query.weeks);
  const owner = new Types.ObjectId(req.userId);
  const monday = mondayOf(localToday()).getTime();
  const first = new Date(monday - (weeks - 1) * 7 * DAY_MS);
  const [rows, goal] = await Promise.all([
    Workout.aggregate([
      { $match: { owner, date: { $gte: first, $lt: new Date(monday + 7 * DAY_MS) } } },
      { $group: { _id: { $floor: { $divide: [{ $subtract: ["$date", first] }, 7 * DAY_MS] } }, minutes: { $sum: "$duration" }, sessions: { $sum: 1 } } },
    ]),
    FitnessGoal.findOne({ owner }),
  ]);
  const byIndex = new Map(rows.map((r) => [r._id as number, r]));
  const target = { weeklyMinutes: goal?.weeklyMinutes ?? null, weeklySessions: goal?.weeklySessions ?? null };
  const data = Array.from({ length: weeks }, (_, i) => {
    const r = byIndex.get(i);
    const minutes = r?.minutes ?? 0;
    const sessions = r?.sessions ?? 0;
    return {
      weekStart: new Date(first.getTime() + i * 7 * DAY_MS).toISOString().slice(0, 10),
      minutes,
      sessions,
      minutesPercent: percent(minutes, target.weeklyMinutes),
      sessionsPercent: percent(sessions, target.weeklySessions),
    };
  });
  res.json({ data: { goal: target, weeks: data } });
});

// Premium: estimated calories burned over the last ?days=N local days (default 30), per workout, day and week.
// Free accounts get 403 here; the ordinary workout list never carries calorie figures.
router.get("/calories", authMiddleware, requireFeature("calories"), async (req: AuthRequest, res) => {
  const days = parse(z.coerce.number().int().min(1).max(366).default(30), req.query.days);
  const owner = new Types.ObjectId(req.userId);
  const to = localToday();
  const from = new Date(to.getTime() - (days - 1) * DAY_MS);
  const [workouts, weights] = await Promise.all([
    Workout.find({ owner, date: { $gte: from, $lt: new Date(to.getTime() + DAY_MS) } }).sort({ date: -1 }),
    WeightEntry.find({ owner }).sort({ date: 1 }).select("date weightKg"),
  ]);

  const rows = workouts.map((w) => {
    const weightKg = weightFor(w.date, weights);
    const met = MET[w.type];
    return { _id: w._id, date: w.date, type: w.type, duration: w.duration, met, weightKg, kcal: weightKg === null ? null : estimateKcal(met, weightKg, w.duration) };
  });
  const byDay = new Map<string, number>();
  for (const r of rows) if (r.kcal !== null) byDay.set(r.date.toISOString().slice(0, 10), (byDay.get(r.date.toISOString().slice(0, 10)) ?? 0) + r.kcal);
  const daily = Array.from({ length: days }, (_, i) => {
    const date = new Date(from.getTime() + i * DAY_MS).toISOString().slice(0, 10);
    return { date, kcal: byDay.get(date) ?? 0 };
  });
  const weekly = new Map<string, number>();
  for (const d of daily) {
    const week = mondayOf(new Date(`${d.date}T00:00:00Z`)).toISOString().slice(0, 10);
    weekly.set(week, (weekly.get(week) ?? 0) + d.kcal);
  }
  res.json({
    data: {
      from: from.toISOString().slice(0, 10),
      to: to.toISOString().slice(0, 10),
      needsWeight: weights.length === 0,
      total: rows.reduce((s, r) => s + (r.kcal ?? 0), 0),
      daily,
      weekly: [...weekly].map(([weekStart, kcal]) => ({ weekStart, kcal })),
      workouts: rows,
    },
  });
});

export const weightRouter = crudRouter({
  model: WeightEntry,
  schema: z.object({ weightKg: z.coerce.number().min(1).max(500), date: z.coerce.date(), notes: z.string().trim().max(200).optional() }),
  filter: (q) => dateRange("date", q.startDate, q.endDate),
  sort: { date: -1 },
});

router.use(crudRouter({ model: Workout, schema: workoutSchema, filter, sort: { date: -1 }, sortable: ["date", "duration"] }));

export default router;

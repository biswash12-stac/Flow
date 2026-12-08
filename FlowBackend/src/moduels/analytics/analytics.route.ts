import { localToday } from "../../utils/dates.js";
import { Router } from "express";
import { Types } from "mongoose";
import { authMiddleware, type AuthRequest } from "../../middleware/authMiddleware.js";
import { Assignment } from "../assignment/assignment.model.js";
import { requireFeature } from "../../utils/entitlements.js";
import { Expense, EXPENSE_ONLY } from "../expense/expense.model.js";
import { Workout } from "../fitness/fitness.model.js";
import { Goal, goalPercent } from "../goal/goal.model.js";

// FR-7: aggregates computed on read (no stored analytics at MVP, per the schema doc).
const DAY_MS = 24 * 60 * 60 * 1000;
const owner = (req: AuthRequest) => new Types.ObjectId(req.userId);
const daysAgo = (n: number) => new Date(Date.now() - n * DAY_MS);
const WEEK_KEY = { $dateToString: { format: "%G-W%V", date: "$date" } };
const MONTH_KEY = (field: string) => ({ $dateToString: { format: "%Y-%m", date: field } });

const router = Router();
router.use(authMiddleware);

// FR-7.1 spend per period and category (Premium). ?period=week (last 12 weeks) | month (last 6 months, default)
router.get("/expenses", requireFeature("categoryAnalytics"), async (req: AuthRequest, res) => {
  const weekly = req.query.period === "week";
  const rows = await Expense.aggregate([
    { $match: { owner: owner(req), ...EXPENSE_ONLY, date: { $gte: daysAgo(weekly ? 84 : 183) } } },
    { $group: { _id: { period: weekly ? WEEK_KEY : MONTH_KEY("$date"), category: "$category" }, total: { $sum: "$amount" } } },
    { $sort: { "_id.period": 1 } },
  ]);
  res.json({ data: rows.map((r) => ({ period: r._id.period, category: r._id.category, total: r.total })) });
});

// FR-7.2 sessions and minutes per week, last 12 weeks.
router.get("/fitness", async (req: AuthRequest, res) => {
  const rows = await Workout.aggregate([
    { $match: { owner: owner(req), date: { $gte: daysAgo(84) } } },
    { $group: { _id: WEEK_KEY, sessions: { $sum: 1 }, minutes: { $sum: "$duration" } } },
    { $sort: { _id: 1 } },
  ]);
  res.json({ data: rows.map((r) => ({ week: r._id, sessions: r.sessions, minutes: r.minutes })) });
});

// FR-7.3 completion rate overall and per due month.
router.get("/assignments", async (req: AuthRequest, res) => {
  const [byMonth, overdue] = await Promise.all([
    Assignment.aggregate([
      { $match: { owner: owner(req) } },
      { $group: { _id: MONTH_KEY("$dueDate"), total: { $sum: 1 }, done: { $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] } } } },
      { $sort: { _id: 1 } },
    ]),
    Assignment.countDocuments({ owner: owner(req), status: { $ne: "done" }, dueDate: { $lt: localToday() } }),
  ]);
  const total = byMonth.reduce((s, m) => s + m.total, 0);
  const done = byMonth.reduce((s, m) => s + m.done, 0);
  res.json({
    data: {
      total,
      done,
      overdue,
      completionRate: total ? Math.round((done / total) * 100) : 0,
      byMonth: byMonth.map((m) => ({ month: m._id, total: m.total, done: m.done })),
    },
  });
});

// FR-7.4 progress overview across goals.
router.get("/goals", async (req: AuthRequest, res) => {
  const goals = await Goal.find({ owner: owner(req) });
  const counts = { active: 0, completed: 0, abandoned: 0 };
  for (const g of goals) counts[g.status as keyof typeof counts]++;
  const active = goals.filter((g) => g.status === "active");
  const avg = active.length ? Math.round(active.reduce((s, g) => s + goalPercent(g), 0) / active.length) : 0;
  res.json({ data: { counts, averageProgress: avg, active } });
});

export default router;

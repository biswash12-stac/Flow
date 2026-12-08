import { Router } from "express";
import { Types } from "mongoose";
import { authMiddleware, type AuthRequest } from "../../middleware/authMiddleware.js";
import { Assignment } from "../assignment/assignment.model.js";
import { Expense, EXPENSE_ONLY } from "../expense/expense.model.js";
import { Workout } from "../fitness/fitness.model.js";
import { Goal } from "../goal/goal.model.js";
import { LabReport } from "../labReport/labReport.model.js";
import { DAY_MS, localToday, mondayOf } from "../../utils/dates.js";

const router = Router();
router.use(authMiddleware);

// FR-6: one response with today's expenses, this week's workouts, upcoming assignments, active goals.
router.get("/", async (req: AuthRequest, res) => {
  const owner = new Types.ObjectId(req.userId);
  // Stored dates are UTC midnight of a calendar day; today is the user's local calendar day.
  const today = localToday();
  const tomorrow = new Date(today.getTime() + DAY_MS);
  const weekStart = mondayOf(today);

  const [expenses, workouts, assignments, labs, goals] = await Promise.all([
    Expense.find({ owner, ...EXPENSE_ONLY, date: { $gte: today, $lt: tomorrow } }).sort({ date: -1 }),
    Workout.find({ owner, date: { $gte: weekStart, $lt: tomorrow } }).sort({ date: -1 }),
    Assignment.find({ owner, status: { $ne: "done" } }).sort({ dueDate: 1 }).limit(5).populate("subject"),
    LabReport.find({ owner, status: { $ne: "done" } }).sort({ dueDate: 1 }).limit(5).populate("subject"),
    Goal.find({ owner, status: "active" }).sort({ deadline: 1 }).limit(5),
  ]);

  res.json({
    data: {
      today: { expenses, total: expenses.reduce((s, e) => s + e.amount, 0) },
      week: { workouts, sessions: workouts.length, minutes: workouts.reduce((s, w) => s + w.duration, 0) },
      // Regular assignments and labs together, soonest first; `kind` tells them apart.
      upcomingAssignments: [
        ...assignments.map((a) => ({ ...a.toJSON(), kind: "assignment" as const })),
        ...labs.map((l) => ({ ...l.toJSON(), kind: "lab" as const })),
      ]
        .filter((w) => w.status !== "done")
        .sort((a, b) => +new Date(a.dueDate as Date) - +new Date(b.dueDate as Date))
        .slice(0, 5),
      activeGoals: goals,
    },
  });
});

export default router;

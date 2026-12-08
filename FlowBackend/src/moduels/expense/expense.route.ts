import { localToday, mondayOf } from "../../utils/dates.js";
import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { authMiddleware, type AuthRequest } from "../../middleware/authMiddleware.js";
import { crudRouter } from "../../utils/crud.js";
import { featuresOf, requireFeature } from "../../utils/entitlements.js";
import { BadRequestError } from "../../utils/error.js";
import { dateRange, parse } from "../../utils/validate.js";
import { Expense, EXPENSE_CATEGORIES, EXPENSE_ONLY, INCOME_CATEGORIES, TRANSACTION_TYPES } from "./expense.model.js";

const DAY_MS = 86_400_000;

const transactionSchema = z.object({
  type: z.enum(TRANSACTION_TYPES).optional(),
  amount: z.coerce.number().positive("amount must be a positive number").max(10_000_000),
  category: z.enum([...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])] as [string, ...string[]]),
  note: z.string().trim().max(200).optional(),
  date: z.coerce.date(),
});

const typeFilter = (t: unknown) => (t === "income" ? { type: "income" } : t === "expense" ? EXPENSE_ONLY : {});

const filter = (q: AuthRequest["query"]) => ({
  ...dateRange("date", q.startDate, q.endDate),
  ...typeFilter(q.type),
  ...(q.category ? { category: String(q.category) } : {}),
});

/** Income, expense and balance over a match, in one pass. Records without `type` count as expense. */
const totals = async (match: Record<string, unknown>) => {
  const [r] = await Expense.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        income: { $sum: { $cond: [{ $eq: ["$type", "income"] }, "$amount", 0] } },
        expense: { $sum: { $cond: [{ $eq: ["$type", "income"] }, 0, "$amount"] } },
        count: { $sum: 1 },
      },
    },
  ]);
  const income = r?.income ?? 0;
  const expense = r?.expense ?? 0;
  return { income, expense, balance: Math.round((income - expense) * 100) / 100, count: r?.count ?? 0 };
};

const byCategory = (match: Record<string, unknown>) =>
  Expense.aggregate([
    { $match: { ...match, ...EXPENSE_ONLY } },
    { $group: { _id: "$category", total: { $sum: "$amount" }, count: { $sum: 1 } } },
    { $sort: { total: -1 } },
  ]).then((rows) => rows.map((c) => ({ category: c._id, total: c.total, count: c.count })));

// Dates are stored as UTC midnight (from <input type="date">), so periods are UTC too; "now" is the local day.
const monthBounds = (month: unknown) => {
  const m = month === undefined ? localToday().toISOString().slice(0, 7) : String(month);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) throw new BadRequestError("month must look like 2026-12");
  const [y, mo] = m.split("-").map(Number) as [number, number];
  return { month: m, start: new Date(Date.UTC(y, mo - 1, 1)), end: new Date(Date.UTC(y, mo, 1)) };
};

const router = Router();

// Totals for the current list filter. Category breakdown is Premium, so free users get it as null.
router.get("/summary", authMiddleware, async (req: AuthRequest, res) => {
  const match = { owner: new Types.ObjectId(req.userId), ...filter(req.query) };
  const premium = (await featuresOf(req.userId!)).categoryAnalytics;
  res.json({ data: { ...(await totals(match)), byCategory: premium ? await byCategory(match) : null } });
});

// Monthly report (all plans): income, expense and balance for ?month=YYYY-MM (default: this month).
router.get("/reports/monthly", authMiddleware, async (req: AuthRequest, res) => {
  const { month, start, end } = monthBounds(req.query.month);
  const owner = new Types.ObjectId(req.userId);
  res.json({ data: { month, ...(await totals({ owner, date: { $gte: start, $lt: end } })) } });
});

// Weekly report (Premium): last ?weeks=N Monday-to-Sunday weeks, newest last.
router.get("/reports/weekly", authMiddleware, requireFeature("weeklyReports"), async (req: AuthRequest, res) => {
  const weeks = parse(z.coerce.number().int().min(1).max(26).default(8), req.query.weeks);
  const owner = new Types.ObjectId(req.userId);
  const monday = mondayOf(localToday()).getTime();
  const data = await Promise.all(
    Array.from({ length: weeks }, async (_, i) => {
      const start = new Date(monday - (weeks - 1 - i) * 7 * DAY_MS);
      const end = new Date(start.getTime() + 7 * DAY_MS);
      return { weekStart: start.toISOString().slice(0, 10), ...(await totals({ owner, date: { $gte: start, $lt: end } })) };
    }),
  );
  res.json({ data });
});

// Category breakdown of spending (Premium) for ?month=YYYY-MM.
router.get("/reports/categories", authMiddleware, requireFeature("categoryAnalytics"), async (req: AuthRequest, res) => {
  const { month, start, end } = monthBounds(req.query.month);
  const owner = new Types.ObjectId(req.userId);
  res.json({ data: { month, categories: await byCategory({ owner, date: { $gte: start, $lt: end } }) } });
});

router.use(
  crudRouter({
    model: Expense,
    schema: transactionSchema,
    filter,
    sort: { date: -1 },
    sortable: ["date", "amount"],
    // The category has to belong to the transaction's type. On edits without a type, the stored type decides.
    beforeWrite: async (body, owner, id) => {
      if (!body.category && !body.type) return;
      const stored = id ? await Expense.findOne({ _id: id, owner }).select("type category") : null;
      const type = body.type ?? stored?.type ?? "expense";
      const category = body.category ?? stored?.category;
      const allowed: readonly string[] = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      if (category && !allowed.includes(category)) {
        throw new BadRequestError(`category: Choose an ${type} category`, [`category: Choose an ${type} category`]);
      }
    },
  }),
);

export default router;

import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { authMiddleware, requireAdmin, type AuthRequest } from "../../middleware/authMiddleware.js";
import { getPlanSettings, grantPremium, revokePremium } from "../../utils/entitlements.js";
import { BadRequestError, NotFoundError } from "../../utils/error.js";
import { calculatePagination } from "../../utils/helpers.js";
import { parse } from "../../utils/validate.js";
import { Assignment } from "../assignment/assignment.model.js";
import { audit, AuditLog } from "../audit/audit.model.js";
import { User } from "../auth/auth.model.js";
import { publicUser } from "../auth/auth.service.js";
import { Expense } from "../expense/expense.model.js";
import { Workout } from "../fitness/fitness.model.js";
import { Goal } from "../goal/goal.model.js";
import { LabReport } from "../labReport/labReport.model.js";
import { Payment, PAYMENT_STATUSES } from "../payment/payment.model.js";
import { PlanSettings } from "../settings/settings.model.js";
import { Subject } from "../subject/subject.model.js";
import { Subscription } from "../subscription/subscription.model.js";

// Admins manage accounts, plans and payments. No route here returns students' assignments, notes,
// transactions or workouts: only counts and account fields.
const router = Router();
router.use(authMiddleware, requireAdmin);

const page = (req: AuthRequest) => calculatePagination(Number(req.query.page) || 1, Number(req.query.limit) || 20);
const userId = (v: unknown) => {
  if (!Types.ObjectId.isValid(String(v))) throw new NotFoundError("User not found");
  return String(v);
};
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

router.get("/stats", async (_req, res) => {
  const now = new Date();
  const [users, admins, suspended, premium, newThisWeek, subjects, assignments, labReports, transactions, workouts, goals, payments, revenue] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: "admin" }),
    User.countDocuments({ status: "suspended" }),
    User.countDocuments({ plan: "pro", planExpiresAt: { $gt: now } }),
    User.countDocuments({ createdAt: { $gte: new Date(now.getTime() - 7 * 86_400_000) } }),
    Subject.countDocuments(),
    Assignment.countDocuments(),
    LabReport.countDocuments(),
    Expense.countDocuments(),
    Workout.countDocuments(),
    Goal.countDocuments(),
    Payment.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Payment.aggregate([{ $match: { status: "COMPLETE" } }, { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }]),
  ]);
  res.json({
    data: {
      users, admins, suspended, premium, newThisWeek,
      usage: { subjects, assignments, labReports, transactions, workouts, goals },
      payments: Object.fromEntries(payments.map((p) => [p._id, p.count])),
      revenue: revenue[0]?.total ?? 0,
      completedPayments: revenue[0]?.count ?? 0,
    },
  });
});

// ?q= searches name and email; ?status= and ?plan= narrow the list.
router.get("/users", async (req: AuthRequest, res) => {
  const { page: p, limit, skip } = page(req);
  const where: Record<string, unknown> = {};
  const q = String(req.query.q ?? "").trim().slice(0, 100);
  if (q) where.$or = [{ name: new RegExp(escapeRegex(q), "i") }, { email: new RegExp(escapeRegex(q), "i") }];
  if (req.query.status === "suspended") where.status = "suspended";
  if (req.query.status === "active") where.status = { $ne: "suspended" };
  if (req.query.plan === "pro") Object.assign(where, { plan: "pro", planExpiresAt: { $gt: new Date() } });
  const [users, total] = await Promise.all([User.find(where).sort({ createdAt: -1 }).skip(skip).limit(limit), User.countDocuments(where)]);
  res.json({ data: users.map((u) => ({ ...publicUser(u), createdAt: u.get("createdAt") })), pagination: { page: p, limit, total } });
});

// Role and account status. Plans change only through the premium endpoints below.
router.patch("/users/:id", async (req: AuthRequest, res) => {
  const id = userId(req.params.id);
  const body = parse(z.object({ role: z.enum(["user", "admin"]).optional(), status: z.enum(["active", "suspended"]).optional() }), req.body);
  if (id === req.userId && body.role === "user") throw new BadRequestError("You cannot remove your own admin role");
  if (id === req.userId && body.status === "suspended") throw new BadRequestError("You cannot suspend your own account");
  const before = await User.findById(id).select("role status");
  if (!before) throw new NotFoundError("User not found");
  const user = await User.findByIdAndUpdate(id, body, { returnDocument: "after", runValidators: true });
  if (body.role && body.role !== before.role) await audit(req.userId!, "user.role", id, { from: before.role, to: body.role });
  if (body.status && body.status !== (before.status ?? "active")) await audit(req.userId!, `user.${body.status === "suspended" ? "suspend" : "activate"}`, id);
  res.json({ data: publicUser(user!) });
});

router.post("/users/:id/premium", async (req: AuthRequest, res) => {
  const id = userId(req.params.id);
  const { days } = parse(z.object({ days: z.coerce.number().int().min(1).max(366) }), req.body);
  const expiresAt = await grantPremium(id, days, "admin", { grantedBy: req.userId! });
  await audit(req.userId!, "premium.grant", id, { days, expiresAt });
  res.json({ data: publicUser((await User.findById(id))!) });
});

router.delete("/users/:id/premium", async (req: AuthRequest, res) => {
  const id = userId(req.params.id);
  if (!(await User.exists({ _id: id }))) throw new NotFoundError("User not found");
  await revokePremium(id);
  await audit(req.userId!, "premium.revoke", id);
  res.json({ data: publicUser((await User.findById(id))!) });
});

router.get("/subscriptions", async (req: AuthRequest, res) => {
  const { page: p, limit, skip } = page(req);
  const where = req.query.user && Types.ObjectId.isValid(String(req.query.user)) ? { user: String(req.query.user) } : {};
  const [data, total] = await Promise.all([
    Subscription.find(where).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("user", "name email").populate("payment", "amount refId"),
    Subscription.countDocuments(where),
  ]);
  res.json({ data, pagination: { page: p, limit, total } });
});

router.get("/settings/plans", async (_req, res) => {
  res.json({ data: await getPlanSettings() });
});

router.put("/settings/plans", async (req: AuthRequest, res) => {
  const body = parse(
    z.object({
      proPrice: z.coerce.number().int().min(1).max(100_000),
      proDurationDays: z.coerce.number().int().min(1).max(366),
      freeMaxSubjects: z.coerce.number().int().min(1).max(100),
    }),
    req.body,
  );
  const before = await getPlanSettings();
  await PlanSettings.findOneAndUpdate({ key: "plans" }, { ...body, updatedBy: req.userId }, { upsert: true, runValidators: true });
  await audit(req.userId!, "settings.plans", null, { from: before, to: body });
  res.json({ data: await getPlanSettings() });
});

router.get("/payments", async (req: AuthRequest, res) => {
  const { page: p, limit, skip } = page(req);
  const status = PAYMENT_STATUSES.find((s) => s === req.query.status);
  const where = status ? { status } : {};
  const [payments, total] = await Promise.all([
    Payment.find(where).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("owner", "name email"),
    Payment.countDocuments(where),
  ]);
  res.json({ data: payments, pagination: { page: p, limit, total } });
});

router.get("/audit-logs", async (req: AuthRequest, res) => {
  const { page: p, limit, skip } = page(req);
  const [data, total] = await Promise.all([
    AuditLog.find().sort({ createdAt: -1 }).skip(skip).limit(limit).populate("actor", "name email").populate("target", "name email"),
    AuditLog.countDocuments(),
  ]);
  res.json({ data, pagination: { page: p, limit, total } });
});

export default router;

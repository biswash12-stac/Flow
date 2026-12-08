import type { NextFunction, Response } from "express";
import { Types } from "mongoose";
import { env } from "../config/env.js";
import type { AuthRequest } from "../middleware/authMiddleware.js";
import { User } from "../moduels/auth/auth.model.js";
import { PlanSettings } from "../moduels/settings/settings.model.js";
import { Subscription } from "../moduels/subscription/subscription.model.js";
import { ForbiddenError, NotFoundError } from "./error.js";

export type PlanCode = "free" | "pro";
export type Settings = { proPrice: number; proDurationDays: number; freeMaxSubjects: number };

/** Current plan settings: the admin-saved document, else env defaults. */
export const getPlanSettings = async (): Promise<Settings> => {
  const s = await PlanSettings.findOne({ key: "plans" });
  return {
    proPrice: s?.proPrice ?? env.PRO_PRICE,
    proDurationDays: s?.proDurationDays ?? env.PRO_DURATION_DAYS,
    freeMaxSubjects: s?.freeMaxSubjects ?? env.FREE_MAX_SUBJECTS,
  };
};

/** Every plan difference lives here; routes ask for a feature, never for a plan name. */
export const planFeatures = (plan: PlanCode, settings: Settings) =>
  plan === "pro"
    ? { maxSubjects: Infinity, multipleSemesters: true, weeklyReports: true, categoryAnalytics: true, calories: true, notes: true }
    : { maxSubjects: settings.freeMaxSubjects, multipleSemesters: false, weeklyReports: false, categoryAnalytics: false, calories: false, notes: false };

export type Feature = "weeklyReports" | "categoryAnalytics" | "calories" | "notes";

type PlanFields = { plan?: string | null; planExpiresAt?: Date | null };

/** Premium is active only while its expiry is in the future; a missing expiry never counts. */
export const effectivePlan = (u: PlanFields | null | undefined, now = new Date()): PlanCode =>
  u?.plan === "pro" && u.planExpiresAt && u.planExpiresAt > now ? "pro" : "free";

export const planOf = async (userId: string) => effectivePlan(await User.findById(userId).select("plan planExpiresAt"));

export const featuresOf = async (userId: string) => {
  const plan = await planOf(userId);
  return { plan, ...planFeatures(plan, await getPlanSettings()) };
};

export const requireFeature = (feature: Feature) => async (req: AuthRequest, _res: Response, next: NextFunction) => {
  if (!(await featuresOf(req.userId!))[feature]) throw new ForbiddenError("This is a Premium feature. Upgrade to use it.");
  next();
};

/**
 * Grants Premium for `days`, extending from the current expiry when still active, and records history.
 * The only code path that may set plan "pro".
 */
export const grantPremium = async (userId: string, days: number, source: "payment" | "admin", ref: { payment?: Types.ObjectId | string; grantedBy?: string } = {}) => {
  const user = await User.findById(userId).select("plan planExpiresAt");
  if (!user) throw new NotFoundError("User not found");
  const now = new Date();
  const startsAt = effectivePlan(user, now) === "pro" ? user.planExpiresAt! : now;
  const expiresAt = new Date(startsAt.getTime() + days * 86_400_000);
  await Subscription.create({ user: userId, plan: "pro", startsAt, expiresAt, source, payment: ref.payment ?? null, grantedBy: ref.grantedBy ?? null });
  await User.updateOne({ _id: userId }, { plan: "pro", planExpiresAt: expiresAt });
  return expiresAt;
};

/**
 * Premium for a completed payment, exactly once. Safe to call again at any time: it also repairs a
 * grant cut short by a crash (payment marked COMPLETE but no grant, or a grant the user record missed).
 */
export const grantForPayment = async (userId: string, paymentId: Types.ObjectId, days: number) => {
  const existing = await Subscription.findOne({ payment: paymentId });
  if (!existing) {
    try {
      await grantPremium(userId, days, "payment", { payment: paymentId });
    } catch (err: any) {
      if (err?.code !== 11000) throw err; // a concurrent call already granted it
    }
    return;
  }
  if (existing.revokedAt) return;
  await User.updateOne(
    { _id: userId, $or: [{ planExpiresAt: null }, { planExpiresAt: { $lt: existing.expiresAt } }] },
    { plan: "pro", planExpiresAt: existing.expiresAt },
  );
};

/** Ends Premium now (admin action). History rows that are still running are marked revoked. */
export const revokePremium = async (userId: string) => {
  const now = new Date();
  await Subscription.updateMany({ user: userId, expiresAt: { $gt: now }, revokedAt: null }, { revokedAt: now });
  await User.updateOne({ _id: userId }, { plan: "free", planExpiresAt: null });
};

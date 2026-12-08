import { BookOpen, Dumbbell, GraduationCap, Lightbulb, PiggyBank, Target, type LucideIcon } from "lucide-react";
import { money, todayISO } from "./format";
import type { Goal, GoalCategory } from "./types";

type GoalType = {
  label: string; icon: LucideIcon; title: string;
  /** Label of the name field, "Goal" unless the type says otherwise (a book's name). */
  name?: string;
  /** Field labels; null = the type has no such number (a skill is just done or not). */
  target: string | null; done: string | null;
  /** Word on the button that completes a goal without a target. */
  finish?: string;
  /** Fixed unit for the type; with `units` the student picks one; neither = free text (Other). */
  unit: string; units?: string[];
};

/** Per goal type: only the questions that type needs, in its own words. */
export const GOAL_TYPES: Record<GoalCategory, GoalType> = {
  savings: { label: "Savings", icon: PiggyBank, title: "e.g. Save for a new laptop", target: "Amount to save (Rs)", done: "Saved so far (Rs)", unit: "Rs" },
  study: { label: "Study", icon: GraduationCap, title: "e.g. Finish Data Structures", target: "Chapters to cover", done: "Covered so far", unit: "chapters" },
  skill: { label: "Skill", icon: Lightbulb, title: "e.g. Learn React", target: null, done: null, finish: "Mark as learned", unit: "" },
  fitness: { label: "Fitness", icon: Dumbbell, title: "e.g. Run 50 km this month", target: "Target", done: "Done so far", unit: "km", units: ["km", "workouts", "minutes", "kg"] },
  reading: { label: "Reading", icon: BookOpen, name: "Book name", title: "e.g. Atomic Habits", target: null, done: "Pages read so far", finish: "Mark as finished", unit: "pages" },
  other: { label: "Other", icon: Target, title: "e.g. Volunteer 20 hours", target: "Target", done: "Done so far", unit: "" },
};
export const CATEGORY_ORDER = Object.keys(GOAL_TYPES) as GoalCategory[];
export const typeOf = (g: Pick<Goal, "category">) => GOAL_TYPES[g.category ?? "other"] ?? GOAL_TYPES.other;

/** "Rs 3,000" for savings, "3 books" otherwise. */
export const amount = (g: Pick<Goal, "category" | "unit">, n: number) => {
  const v = Math.round(n * 100) / 100;
  return g.category === "savings" || g.unit === "Rs" ? money(v) : `${v.toLocaleString("en-IN")}${g.unit ? ` ${g.unit}` : ""}`;
};

const DAY = 86_400_000;
export const daysLeft = (deadline: string) => Math.round((Date.parse(deadline.slice(0, 10)) - Date.parse(todayISO())) / DAY);

/** What it takes to finish on time, e.g. "About Rs 1,750 a week to finish on time". */
export function pace(g: Goal): string | null {
  if (!g.targetValue) return null;
  const left = g.targetValue - g.currentValue;
  const days = daysLeft(g.deadline);
  if (g.status !== "active" || left <= 0 || days <= 0) return null;
  const [per, n] = days >= 14 ? ["a week", left / (days / 7)] : ["a day", left / days];
  const shown = g.category === "savings" || g.unit === "Rs" ? Math.ceil(n) : Math.ceil(n * 10) / 10;
  return `About ${amount(g, shown)} ${per} to finish on time`;
}

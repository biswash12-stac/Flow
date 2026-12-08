import { env } from "../config/env.js";

export const DAY_MS = 86_400_000;

/**
 * Calendar dates (deadlines, expense and workout dates) are stored as UTC midnight of the chosen day,
 * so "today" must be the user's calendar day in the app time zone, expressed the same way.
 * Asia/Kathmandu is UTC+05:45 with no daylight saving.
 */
export const localToday = (now = new Date(), timeZone = env.APP_TIME_ZONE) => {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return new Date(`${ymd}T00:00:00Z`);
};

/** Monday of the local week containing `day` (a UTC-midnight calendar date). */
export const mondayOf = (day: Date) => new Date(day.getTime() - ((day.getUTCDay() + 6) % 7) * DAY_MS);

/** Unfinished work is overdue once its due day has ended in the app time zone. */
export const isOverdue = (dueDate: Date, done: boolean, now = new Date()) => !done && dueDate < localToday(now);

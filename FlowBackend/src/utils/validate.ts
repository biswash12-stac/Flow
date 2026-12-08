import type { z } from "zod";
import { BadRequestError } from "./error.js";

/** Parse untrusted input with a zod schema; throws a 400 listing every problem. */
export const parse = <T extends z.ZodType>(schema: T, data: unknown): z.infer<T> => {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message));
    throw new BadRequestError(details[0] ?? "Validation failed", details);
  }
  return result.data;
};

/** Mongo date-range filter from optional query strings, e.g. ?startDate=&endDate= */
export const dateRange = (field: string, from: unknown, to: unknown) => {
  const cond: Record<string, Date> = {};
  if (from) cond.$gte = new Date(String(from));
  if (to) cond.$lte = new Date(String(to));
  return Object.keys(cond).length ? { [field]: cond } : {};
};

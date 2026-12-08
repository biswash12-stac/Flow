import { z } from "zod";
import type { AuthRequest } from "../../middleware/authMiddleware.js";
import { crudRouter } from "../../utils/crud.js";
import { Goal, GOAL_CATEGORIES, GOAL_STATUSES } from "./goal.model.js";

const goalSchema = z.object({
  title: z.string().trim().min(1).max(120),
  category: z.enum(GOAL_CATEGORIES).optional(),
  targetValue: z.coerce.number().positive().nullable().optional(),
  currentValue: z.coerce.number().min(0).optional(),
  unit: z.string().trim().max(20).optional(),
  deadline: z.coerce.date(),
  status: z.enum(GOAL_STATUSES).optional(),
});

const filter = (q: AuthRequest["query"]) => ({
  ...(q.status ? { status: String(q.status) } : {}),
  ...(q.category ? { category: String(q.category) } : {}),
});

export default crudRouter({ model: Goal, schema: goalSchema, filter, sort: { deadline: 1 } });

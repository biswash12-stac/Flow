import { Router } from "express";
import type { Model } from "mongoose";
import type { z } from "zod";
import { authMiddleware, type AuthRequest } from "../middleware/authMiddleware.js";
import { NotFoundError } from "./error.js";
import { calculatePagination } from "./helpers.js";
import { parse } from "./validate.js";

interface CrudOptions {
  model: Model<any>;
  schema: z.ZodObject<any>;
  /** Builds the list filter from query params. Values must be cast (String/Date), never passed raw. */
  filter: (query: AuthRequest["query"], userId: string) => Record<string, unknown> | Promise<Record<string, unknown>>;
  sort: Record<string, 1 | -1>;
  /** Fields a client may sort by with ?sort=field or ?sort=-field; anything else falls back to `sort`. */
  sortable?: string[];
  /** Ref path to expand on every response, e.g. "subject". */
  populate?: string;
  /** Extra checks on validated create/update input (e.g. referenced ids belong to this user). */
  beforeWrite?: (body: Record<string, any>, userId: string, id?: string) => Promise<void>;
}

/**
 * Owner-scoped CRUD shared by expenses, workouts, assignments, subjects and goals (SRS FR-2..FR-5).
 * Every query includes `owner`, so another user's id simply returns 404.
 */
export const crudRouter = ({ model, schema, filter, sort, sortable = [], populate = "", beforeWrite }: CrudOptions) => {
  const router = Router();
  router.use(authMiddleware);

  router.get("/", async (req: AuthRequest, res) => {
    const { page, limit, skip } = calculatePagination(Number(req.query.page) || 1, Number(req.query.limit) || 20);
    const where = { ...(await filter(req.query, req.userId!)), owner: req.userId };
    const requested = String(req.query.sort ?? "");
    const field = requested.replace(/^-/, "");
    const order = sortable.includes(field) ? { [field]: requested.startsWith("-") ? -1 : 1, _id: 1 } : sort;
    const [data, total] = await Promise.all([
      model.find(where).sort(order as Record<string, 1 | -1>).skip(skip).limit(limit).populate(populate),
      model.countDocuments(where),
    ]);
    res.json({ data, pagination: { page, limit, total } });
  });

  router.post("/", async (req: AuthRequest, res) => {
    const body = parse(schema, req.body);
    await beforeWrite?.(body, req.userId!);
    const created = await model.create({ ...body, owner: req.userId });
    const data = populate ? await created.populate(populate) : created;
    res.status(201).json({ data });
  });

  router.get("/:id", async (req: AuthRequest, res) => {
    const data = await model.findOne({ _id: req.params.id, owner: req.userId }).populate(populate);
    if (!data) throw new NotFoundError();
    res.json({ data });
  });

  router.put("/:id", async (req: AuthRequest, res) => {
    const body = parse(schema.partial(), req.body);
    await beforeWrite?.(body, req.userId!, String(req.params.id));
    const data = await model
      .findOneAndUpdate({ _id: req.params.id, owner: req.userId }, body, { returnDocument: "after", runValidators: true })
      .populate(populate);
    if (!data) throw new NotFoundError();
    res.json({ data });
  });

  router.delete("/:id", async (req: AuthRequest, res) => {
    const data = await model.findOneAndDelete({ _id: req.params.id, owner: req.userId });
    if (!data) throw new NotFoundError();
    res.status(204).end();
  });

  return router;
};

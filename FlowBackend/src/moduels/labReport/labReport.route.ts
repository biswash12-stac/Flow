import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { authMiddleware, type AuthRequest } from "../../middleware/authMiddleware.js";
import { academicFilter, assertOwnSubject, isHttpLink } from "../../utils/academic.js";
import { crudRouter } from "../../utils/crud.js";
import { BadRequestError, NotFoundError } from "../../utils/error.js";
import { parse } from "../../utils/validate.js";
import { ASSIGNMENT_STATUSES } from "../assignment/assignment.model.js";
import { LabReport, labStatus, MAX_QUESTIONS } from "./labReport.model.js";

const link = z.string().trim().max(2000).refine(isHttpLink, "Link must start with http:// or https://");

const labSchema = z.object({
  title: z.string().trim().min(1).max(120),
  subject: z.string().refine((v) => Types.ObjectId.isValid(v), "Choose a subject"),
  description: z.string().trim().max(2000).optional(),
  link: link.optional(),
  dueDate: z.coerce.date(),
  status: z.enum(ASSIGNMENT_STATUSES).optional(),
});

const questionSchema = z.object({
  text: z.string().trim().min(1, "Question text is required").max(1000),
  notes: z.string().trim().max(2000).optional(),
  link: link.optional(),
  done: z.boolean().optional(),
});

const validId = (v: unknown) => {
  if (!Types.ObjectId.isValid(String(v))) throw new NotFoundError();
  return String(v);
};

// Store the status the questions imply, so status filters and dashboards agree with progress.
// `lab` was just loaded with an owner-scoped query, so its _id is already the caller's.
const syncStatus = async <T extends { _id: unknown; status?: unknown; questions?: unknown }>(lab: T) => {
  const status = labStatus(lab.questions as { done?: boolean }[], String(lab.status));
  if (status !== lab.status) await LabReport.updateOne({ _id: lab._id }, { status });
  lab.status = status;
  return lab;
};

const router = Router();

// Questions are edited one at a time; every query is scoped by owner, so another user's lab is a 404.
router.post("/:id/questions", authMiddleware, async (req: AuthRequest, res) => {
  const q = parse(questionSchema, req.body);
  const id = validId(req.params.id);
  const lab = await LabReport.findOne({ _id: id, owner: req.userId! }).select("questions._id");
  if (!lab) throw new NotFoundError();
  // shortcut: a burst of parallel adds can pass the cap by a few; the cap is a safety limit, not a plan rule.
  if (lab.questions.length >= MAX_QUESTIONS) throw new BadRequestError(`A lab report can hold up to ${MAX_QUESTIONS} questions`);
  const data = await LabReport.findOneAndUpdate({ _id: id, owner: req.userId! }, { $push: { questions: q } }, { returnDocument: "after", runValidators: true }).populate("subject");
  if (!data) throw new NotFoundError();
  res.status(201).json({ data: await syncStatus(data) });
});

router.put("/:id/questions/:qid", authMiddleware, async (req: AuthRequest, res) => {
  const q = parse(questionSchema.partial(), req.body);
  const set = Object.fromEntries(Object.entries(q).map(([k, v]) => [`questions.$.${k}`, v]));
  if (!Object.keys(set).length) throw new BadRequestError("Nothing to update");
  const data = await LabReport.findOneAndUpdate(
    { _id: validId(req.params.id), owner: req.userId!, "questions._id": validId(req.params.qid) },
    { $set: set },
    { returnDocument: "after", runValidators: true },
  ).populate("subject");
  if (!data) throw new NotFoundError();
  res.json({ data: await syncStatus(data) });
});

router.delete("/:id/questions/:qid", authMiddleware, async (req: AuthRequest, res) => {
  const data = await LabReport.findOneAndUpdate(
    { _id: validId(req.params.id), owner: req.userId!, "questions._id": validId(req.params.qid) },
    { $pull: { questions: { _id: req.params.qid } } },
    { returnDocument: "after" },
  ).populate("subject");
  if (!data) throw new NotFoundError();
  res.json({ data: await syncStatus(data) });
});

router.use(
  crudRouter({
    model: LabReport,
    schema: labSchema,
    filter: academicFilter,
    sort: { dueDate: 1 },
    sortable: ["dueDate", "status", "title", "createdAt"],
    populate: "subject",
    beforeWrite: (body, owner) => assertOwnSubject(body.subject, owner),
  }),
);

export default router;

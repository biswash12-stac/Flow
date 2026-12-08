import { Types } from "mongoose";
import { z } from "zod";
import { academicFilter, assertOwnSubject, isHttpLink } from "../../utils/academic.js";
import { crudRouter } from "../../utils/crud.js";
import { Assignment, ASSIGNMENT_STATUSES } from "./assignment.model.js";

const assignmentSchema = z.object({
  title: z.string().trim().min(1).max(120),
  subject: z.string().refine((v) => Types.ObjectId.isValid(v), "Choose a subject"),
  description: z.string().trim().max(2000).optional(),
  link: z.string().trim().max(2000).refine(isHttpLink, "Link must start with http:// or https://").optional(),
  dueDate: z.coerce.date(),
  status: z.enum(ASSIGNMENT_STATUSES).optional(),
});

export default crudRouter({
  model: Assignment,
  schema: assignmentSchema,
  filter: academicFilter,
  sort: { dueDate: 1 },
  sortable: ["dueDate", "status", "title", "createdAt"],
  populate: "subject",
  beforeWrite: (body, owner) => assertOwnSubject(body.subject, owner),
});

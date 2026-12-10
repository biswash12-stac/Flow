import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { authMiddleware, type AuthRequest } from "../../middleware/authMiddleware.js";
import { crudRouter } from "../../utils/crud.js";
import { featuresOf } from "../../utils/entitlements.js";
import { ConflictError, ForbiddenError } from "../../utils/error.js";
import { Assignment } from "../assignment/assignment.model.js";
import { LabReport } from "../labReport/labReport.model.js";
import { Subject } from "./subject.model.js";

const subjectSchema = z.object({
  name: z.string().trim().min(1, "Subject name is required").max(40),
  semester: z.string().trim().min(1, "Choose a semester").max(30),
  description: z.string().trim().max(300).optional(),
});

/** "6", "Sem 6" and "Semester 6" are the same semester. */
export const semesterKey = (s: string) => s.match(/\d+/)?.[0] ?? s.trim().toLowerCase();

const router = Router();

// Plan usage for the subject list header, e.g. "3 of 5 subjects".
router.get("/usage", authMiddleware, async (req: AuthRequest, res) => {
  const { plan, maxSubjects: max } = await featuresOf(req.userId!);
  const used = await Subject.countDocuments({ owner: req.userId! });
  res.json({ data: { plan, used, limit: Number.isFinite(max) ? max : null } });
});

// Delete an entire semester workspace (all subjects in it).
// Must be declared BEFORE the crudRouter so ":semester" isn't treated as an _id.
// Refuses if any subject in the workspace still has assignments / lab reports.
router.delete("/semester/:semester", authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const owner = new Types.ObjectId(req.userId);
    const target = semesterKey(String(req.params.semester));

    // Find subjects belonging to this semester, matching via semesterKey (handles "6" / "Sem 6" / "Semester 6").
    const subjects = await Subject.find({ owner }).select("_id semester");
    const ids = subjects.filter((s) => semesterKey(s.semester) === target).map((s) => s._id);

    if (ids.length === 0) {
      res.json({ data: { deleted: 0 } });
      return;
    }

    const inUse =
      (await Assignment.countDocuments({ owner, subject: { $in: ids } })) +
      (await LabReport.countDocuments({ owner, subject: { $in: ids } }));

    if (inUse) {
      throw new ConflictError(
        `This semester has ${inUse} assignment${inUse === 1 ? "" : "s"} or lab report${inUse === 1 ? "" : "s"}. Move or delete them before removing the workspace.`
      );
    }

    const result = await Subject.deleteMany({ _id: { $in: ids }, owner });
    res.json({ data: { deleted: result.deletedCount } });
  } catch (err) {
    next(err);
  }
});

// A subject still used by assignments or lab reports can't be deleted (they would lose their subject).
router.delete("/:id", authMiddleware, async (req: AuthRequest, res, next) => {
  const where = { owner: new Types.ObjectId(req.userId), subject: String(req.params.id) };
  const used = (await Assignment.countDocuments(where)) + (await LabReport.countDocuments(where));
  if (used) throw new ConflictError(`This subject has ${used} assignment${used === 1 ? "" : "s"} or lab report${used === 1 ? "" : "s"}. Move or delete them first.`);
  next();
});

router.use(
  crudRouter({
    model: Subject,
    schema: subjectSchema,
    filter: (q) => (q.semester !== undefined ? { semester: String(q.semester) } : {}),
    sort: { semester: 1, name: 1 },
    beforeWrite: async (body, owner, id) => {
      const features = await featuresOf(owner);
      if (!id) {
        // shortcut: two simultaneous creates can both pass this count; fine for ~100 users.
        const max = features.maxSubjects;
        if ((await Subject.countDocuments({ owner })) >= max) {
          throw new ForbiddenError(`The Free plan allows ${max} subjects. Upgrade to Premium for unlimited subjects.`);
        }
      }
      // Free: one semester workspace. Subjects saved before this rule (or with no semester) are left alone.
      if (body.semester !== undefined && !features.multipleSemesters) {
        const others = await Subject.find({ owner, semester: { $ne: "" }, ...(id ? { _id: { $ne: id } } : {}) }).select("semester");
        const other = others.find((o) => semesterKey(o.semester) !== semesterKey(body.semester));
        if (other) throw new ForbiddenError(`The Free plan includes one semester workspace (${other.semester}). Upgrade to Premium for more semesters.`);
      }
      if (!body.name) return;
      const clash = await Subject.findOne({ owner, name: body.name, ...(id ? { _id: { $ne: id } } : {}) }).collation({ locale: "en", strength: 2 });
      if (clash) throw new ConflictError(`You already have a subject called "${clash.name}"`);
    },
  }),
);

export default router;
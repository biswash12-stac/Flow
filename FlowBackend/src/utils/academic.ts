import { Types } from "mongoose";
import { Subject } from "../moduels/subject/subject.model.js";
import { BadRequestError } from "./error.js";


// Only http(s) links: a stored "javascript:" URL would run when clicked.
export const isHttpLink = (v: string) => v === "" || /^https?:\/\/[^\s]+$/i.test(v);

/** Filter shared by assignments and lab reports: subject, semester (via the user's subjects), status, due range. */
export const academicFilter = async (q: Record<string, unknown>, owner: string) => {
  const where: Record<string, unknown> = {};
  if (q.status) where.status = String(q.status);
  if (q.subject && Types.ObjectId.isValid(String(q.subject))) where.subject = String(q.subject);
  else if (q.semester !== undefined && q.semester !== "") {
    const ids = await Subject.find({ owner, semester: String(q.semester) }).distinct("_id");
    where.subject = { $in: ids };
  }
  const due: Record<string, Date> = {};
  if (q.dueAfter) due.$gte = new Date(String(q.dueAfter));
  if (q.dueBefore) due.$lte = new Date(String(q.dueBefore));
  if (Object.keys(due).length) where.dueDate = due;
  return where;
};

/** The subject must be one of this user's own subjects. */
export const assertOwnSubject = async (subject: unknown, owner: string) => {
  if (subject && !(await Subject.exists({ _id: subject, owner }))) {
    throw new BadRequestError("subject: Choose one of your subjects", ["subject: Choose one of your subjects"]);
  }
};

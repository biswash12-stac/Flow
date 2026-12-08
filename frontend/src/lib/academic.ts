import { day, todayISO } from "./format";
import type { LabReport, Subject } from "./types";

// "done" is stored for compatibility with existing records and shown as "Completed".
export const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "in-progress", label: "In progress" },
  { value: "done", label: "Completed" },
];

export const SORT_OPTIONS = [
  { value: "dueDate", label: "Due soonest" },
  { value: "-dueDate", label: "Due latest" },
  { value: "status", label: "Status" },
];

/** Lab report 1, 2, 3… within each subject, in the order they were added (ObjectIds sort by creation time). */
export const labNumbers = (labs: Pick<LabReport, "_id" | "subject">[]) => {
  const out = new Map<string, number>();
  const perSubject = new Map<string, number>();
  for (const l of [...labs].sort((x, y) => x._id.localeCompare(y._id))) {
    const key = l.subject?._id ?? "";
    const n = (perSubject.get(key) ?? 0) + 1;
    perSubject.set(key, n);
    out.set(l._id, n);
  }
  return out;
};

// Links are validated as http(s) on the server; rel="noopener noreferrer" keeps the opened page from reaching back.
export const linkProps = { target: "_blank", rel: "noopener noreferrer" } as const;

/** A semester typed as just a number reads "Sem: 6"; anything else ("Semester 6", "Fall 2026") as typed. */
export const semLabel = (semester: string) => (/^\d+$/.test(semester.trim()) ? `Sem: ${semester.trim()}` : semester);

export const semesterOptions = (subjects: Subject[]) =>
  [...new Set(subjects.map((s) => s.semester).filter(Boolean))].sort().map((s) => ({ value: s, label: semLabel(s) }));

export const subjectOptions = (subjects: Subject[]) =>
  subjects.map((s) => ({ value: s._id, label: s.semester ? `${s.name} (${semLabel(s.semester)})` : s.name }));

export type DueTone = "bad" | "warn" | "accent" | "neutral";

/** Plain-language deadline. `overdue` comes from the server, which uses the same local calendar day. */
export const dueInfo = (dueDate: string, done: boolean, overdue: boolean): { text: string; tone: DueTone } => {
  const days = Math.round((Date.parse(dueDate.slice(0, 10)) - Date.parse(todayISO())) / 86_400_000);
  if (done) return { text: `Due ${day(dueDate)}`, tone: "neutral" };
  if (overdue) return { text: days < -1 ? `Overdue by ${-days} days` : days === -1 ? "Overdue since yesterday" : "Overdue", tone: "bad" };
  if (days === 0) return { text: "Due today", tone: "warn" };
  if (days === 1) return { text: "Due tomorrow", tone: "warn" };
  if (days <= 7) return { text: `Due in ${days} days`, tone: "accent" };
  return { text: `Due ${day(dueDate)}`, tone: "neutral" };
};

"use client";
import { Check, ChevronDown, ExternalLink, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { dueInfo, linkProps, type DueTone } from "@/lib/academic";
import { api } from "@/lib/api";
import type { Assignment, LabQuestion, LabReport } from "@/lib/types";
import { Badge, Button, Input, Textarea } from "../ui";

const dueTones: Record<DueTone, string> = { bad: "text-bad font-medium", warn: "text-warn font-medium", accent: "text-accent", neutral: "text-muted" };

/** Says what kind of work this is in words, not only by colour. */
export const KindTag = ({ kind, n }: { kind: "assignment" | "lab"; n?: number | undefined }) =>
  kind === "lab" ? (
    <span className="inline-flex h-5 items-center rounded bg-accent-soft px-1.5 text-xs font-semibold whitespace-nowrap text-accent">Lab report{n ? ` ${n}` : ""}</span>
  ) : (
    <span className="inline-flex h-5 items-center rounded bg-side/8 px-1.5 text-xs font-semibold text-side">Assignment</span>
  );

/** Coloured left edge: what kind of work it is, and red once it is late. */
const edge = (kind: "assignment" | "lab", done: boolean, overdue: boolean) =>
  `border-l-4 ${done ? "border-l-line" : overdue ? "border-l-bad" : kind === "lab" ? "border-l-accent-fill" : "border-l-side"}`;

function Meta({ dueDate, done, overdue, subject, link }: { dueDate: string; done: boolean; overdue: boolean; subject?: string | undefined; link?: string | undefined }) {
  const due = dueInfo(dueDate, done, overdue);
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className={`num ${dueTones[due.tone]}`}>{due.text}</span>
      {subject && <span className="text-muted">{subject}</span>}
      {link && (
        <a href={link} {...linkProps} className="inline-flex items-center gap-1 text-accent underline-offset-4 hover:underline">
          Reference<ExternalLink className="size-3.5" aria-hidden /><span className="sr-only"> (opens in new tab)</span>
        </a>
      )}
    </p>
  );
}

const IconButton = ({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) => (
  <Button size="sm" variant="ghost" onClick={onClick} aria-label={label} title={label} className={`px-2 ${danger ? "hover:text-bad" : ""}`}>{children}</Button>
);

async function run(fn: () => Promise<unknown>, after: () => void, ok?: string) {
  try {
    await fn();
    if (ok) toast.success(ok);
    after();
  } catch (e) {
    toast.error((e as Error).message);
  }
}

export function AssignmentItem({ a, showSubject, onEdit, onChanged }: { a: Assignment; showSubject: boolean; onEdit: () => void; onChanged: () => void }) {
  const done = a.status === "done";
  const toggle = () => run(() => api(`/assignments/${a._id}`, { method: "PUT", body: JSON.stringify({ status: done ? "pending" : "done" }) }), onChanged, done ? "Marked as not completed" : "Assignment completed");
  const remove = () => confirm(`Delete the assignment "${a.title}"?`) && run(() => api(`/assignments/${a._id}`, { method: "DELETE" }), onChanged, "Assignment deleted");

  return (
    <li className={`flex gap-3 rounded-xl border border-line bg-surface p-4 shadow-card transition-colors hover:border-faint/40 ${edge("assignment", done, a.overdue)}`}>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={done}
        aria-label={`${done ? "Mark not completed" : "Mark completed"}: ${a.title}`}
        className={`press mt-0.5 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
          done ? "border-mocha bg-mocha text-white" : "border-line text-transparent hover:border-mocha hover:text-mocha"
        }`}
      >
        <Check className="size-3.5" strokeWidth={3} aria-hidden />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <KindTag kind="assignment" />
          <h3 className={`font-semibold ${done ? "text-muted line-through decoration-faint" : ""}`}>{a.title}</h3>
          {a.status === "in-progress" && <Badge tone="accent">In progress</Badge>}
        </div>
        {a.description && <p className="mt-1 line-clamp-3 text-sm whitespace-pre-line text-muted">{a.description}</p>}
        <Meta dueDate={a.dueDate} done={done} overdue={a.overdue} subject={showSubject ? a.subject?.name : undefined} link={a.link} />
      </div>
      <div className="flex shrink-0 items-start">
        <IconButton label={`Edit ${a.title}`} onClick={onEdit}><Pencil className="size-4" aria-hidden /></IconButton>
        <IconButton label={`Delete ${a.title}`} onClick={remove} danger><Trash2 className="size-4" aria-hidden /></IconButton>
      </div>
    </li>
  );
}

/** Progress as a ring in the same spot as an assignment's checkbox, so both kinds line up. */
const Ring = ({ percent, done }: { percent: number; done: boolean }) => {
  const c = 2 * Math.PI * 10;
  return done ? (
    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-mocha text-white" aria-hidden><Check className="size-3.5" strokeWidth={3} /></span>
  ) : (
    <svg viewBox="0 0 24 24" className="mt-0.5 size-6 shrink-0 -rotate-90" aria-hidden>
      <circle cx="12" cy="12" r="10" fill="none" strokeWidth="3" className="stroke-soft" />
      <circle cx="12" cy="12" r="10" fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-accent-fill" strokeDasharray={`${(percent / 100) * c} ${c}`} />
    </svg>
  );
};

export function LabItem({ lab, num, showSubject, onEdit, onChanged }: { lab: LabReport; num?: number | undefined; showSubject: boolean; onEdit: () => void; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const done = lab.status === "done";
  const { done: n, total, percent } = lab.progress;
  const remove = () =>
    confirm(`Delete the lab report "${lab.title}" and its ${total} question${total === 1 ? "" : "s"}?`) && run(() => api(`/lab-reports/${lab._id}`, { method: "DELETE" }), onChanged, "Lab report deleted");

  return (
    <li className={`overflow-hidden rounded-xl border border-line bg-surface shadow-card transition-colors hover:border-faint/40 ${edge("lab", done, lab.overdue)}`}>
      <div className="flex gap-3 p-4">
        <Ring percent={percent} done={done} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <KindTag kind="lab" n={num} />
            <h3 className={`font-semibold ${done ? "text-muted" : ""}`}>{lab.title}</h3>
            {done && <Badge tone="good">Completed</Badge>}
          </div>
          {lab.description && <p className="mt-1 line-clamp-3 text-sm whitespace-pre-line text-muted">{lab.description}</p>}
          <Meta dueDate={lab.dueDate} done={done} overdue={lab.overdue} subject={showSubject ? lab.subject?.name : undefined} link={lab.link} />
        </div>
        <div className="flex shrink-0 items-start">
          <IconButton label={`Edit ${lab.title}`} onClick={onEdit}><Pencil className="size-4" aria-hidden /></IconButton>
          <IconButton label={`Delete ${lab.title}`} onClick={remove} danger><Trash2 className="size-4" aria-hidden /></IconButton>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-3 border-t border-line px-4 py-2.5 text-left text-sm hover:bg-soft/60 focus-visible:outline-2 focus-visible:outline-focus"
      >
        <span className="font-medium">Questions</span>
        <span className="num text-muted">{total ? `${n} of ${total} done` : "None yet"}</span>
        {total > 0 && (
          <span className="hidden h-1.5 max-w-40 flex-1 overflow-hidden rounded-full bg-soft sm:block" aria-hidden>
            <span className="block h-full rounded-full bg-accent-fill" style={{ width: `${percent}%` }} />
          </span>
        )}
        <ChevronDown className={`ml-auto size-4 text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        <span className="sr-only">{open ? "Hide" : "Show"} questions for {lab.title}</span>
      </button>
      {open && <Questions lab={lab} onChanged={onChanged} />}
    </li>
  );
}

function QuestionEditor({ q, onCancel, onSave }: { q: LabQuestion; onCancel: () => void; onSave: (v: { text: string; notes: string; link: string }) => Promise<void> }) {
  const [v, setV] = useState({ text: q.text, notes: q.notes, link: q.link });
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-2 bg-soft/50 px-4 py-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await onSave(v);
        setBusy(false);
      }}
    >
      <Input aria-label="Question" value={v.text} onChange={(e) => setV({ ...v, text: e.target.value })} required maxLength={1000} />
      <Textarea aria-label="Notes (optional)" placeholder="Notes (optional)" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} maxLength={2000} className="min-h-16" />
      <Input aria-label="Reference link (optional)" type="url" placeholder="Reference link (optional), https://..." value={v.link} onChange={(e) => setV({ ...v, link: e.target.value })} maxLength={2000} />
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" size="sm" loading={busy} disabled={!v.text.trim()}>Save question</Button>
      </div>
    </form>
  );
}

function Questions({ lab, onChanged }: { lab: LabReport; onChanged: () => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const base = `/lab-reports/${lab._id}/questions`;

  const toggle = (q: LabQuestion) => run(() => api(`${base}/${q._id}`, { method: "PUT", body: JSON.stringify({ done: !q.done }) }), onChanged);
  const remove = (q: LabQuestion, i: number) => confirm(`Delete question ${i + 1}?`) && run(() => api(`${base}/${q._id}`, { method: "DELETE" }), onChanged, "Question deleted");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    await run(() => api(base, { method: "POST", body: JSON.stringify({ text }) }), () => { setText(""); onChanged(); });
    setBusy(false);
  }

  return (
    <div className="border-t border-line">
      {lab.questions.length > 0 && (
        <ol className="divide-y divide-line">
          {lab.questions.map((q, i) =>
            editing === q._id ? (
              <li key={q._id}>
                <QuestionEditor
                  q={q}
                  onCancel={() => setEditing(null)}
                  onSave={(v) => run(() => api(`${base}/${q._id}`, { method: "PUT", body: JSON.stringify(v) }), () => { setEditing(null); onChanged(); }, "Question updated")}
                />
              </li>
            ) : (
              <li key={q._id} className="flex items-start gap-3 px-4 py-2.5">
                <input
                  type="checkbox"
                  checked={q.done}
                  onChange={() => toggle(q)}
                  aria-label={`Mark question ${i + 1} ${q.done ? "not done" : "done"}`}
                  className="mt-1 size-4 shrink-0 cursor-pointer accent-[var(--color-mocha)]"
                />
                <div className="min-w-0 flex-1 text-sm">
                  <p className={q.done ? "text-muted line-through decoration-faint" : "text-ink"}><span className="num mr-1.5 text-faint">{i + 1}.</span>{q.text}</p>
                  {q.notes && <p className="mt-0.5 whitespace-pre-line text-muted">{q.notes}</p>}
                  {q.link && (
                    <a href={q.link} {...linkProps} className="mt-0.5 inline-flex items-center gap-1 text-accent underline-offset-4 hover:underline">
                      Reference<ExternalLink className="size-3" aria-hidden /><span className="sr-only"> (opens in new tab)</span>
                    </a>
                  )}
                </div>
                <IconButton label={`Edit question ${i + 1}`} onClick={() => setEditing(q._id)}><Pencil className="size-3.5" aria-hidden /></IconButton>
                <IconButton label={`Delete question ${i + 1}`} onClick={() => remove(q, i)} danger><Trash2 className="size-3.5" aria-hidden /></IconButton>
              </li>
            ),
          )}
        </ol>
      )}
      <form onSubmit={add} className="flex gap-2 border-t border-line bg-soft/40 px-4 py-3 first:border-t-0">
        <Input aria-label={`New question for ${lab.title}`} placeholder="Add a question" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} className="h-10" />
        <Button type="submit" size="sm" variant="secondary" loading={busy} disabled={!text.trim()} className="h-10">Add</Button>
      </form>
    </div>
  );
}

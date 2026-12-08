"use client";
import { BookOpen, ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useArrival } from "@/lib/useArrival";
import { labNumbers, semLabel } from "@/lib/academic";
import { toast } from "sonner";
import { AssignmentDialog, LabDialog } from "@/components/academic/WorkDialogs";
import { AssignmentItem, LabItem } from "@/components/academic/WorkItems";
import { ALL, SubjectDialog, SubjectRail, type Counts } from "@/components/academic/SubjectRail";
import { Button, Card, Empty, ErrorNote, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { api, type Page } from "@/lib/api";
import type { Assignment, LabReport, Subject, SubjectUsage } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type Kind = "all" | "assignment" | "lab";
type Show = "open" | "done" | "all";
type Item = { kind: "assignment"; w: Assignment } | { kind: "lab"; w: LabReport };
type Editing =
  | { type: "subject"; subject: Subject | null }
  | { type: "assignment"; item: Assignment | null }
  | { type: "lab"; item: LabReport | null }
  | null;

// shortcut: loads up to 100 of each kind, plenty for one student; page through the API if that ever stops being true.
const LIST = "?limit=100";

export default function AssignmentsPage() {
  const subjects = useApi<Page<Subject>>(`/subjects${LIST}`);
  const usage = useApi<{ data: SubjectUsage }>("/subjects/usage");
  const assignments = useApi<Page<Assignment>>(`/assignments${LIST}`);
  const labs = useApi<Page<LabReport>>(`/lab-reports${LIST}`);
  const [picked, setPicked] = useState<string | null>(null);
  const [kind, setKind] = useState<Kind>("all");
  const [show, setShow] = useState<Show>("open");
  const [editing, setEditing] = useState<Editing>(null);

  // Dashboard quick action: /assignments?new opens the new-assignment form.
  useArrival("new", () => setEditing({ type: "assignment", item: null }));

  const numbers = useMemo(() => labNumbers(labs.data?.data ?? []), [labs.data]);
  const subjectList = useMemo(() => subjects.data?.data ?? [], [subjects.data]);
  const items = useMemo<Item[]>(
    () => [
      ...(assignments.data?.data ?? []).map((w) => ({ kind: "assignment" as const, w })),
      ...(labs.data?.data ?? []).map((w) => ({ kind: "lab" as const, w })),
    ],
    [assignments.data, labs.data],
  );
  // Opens on the overview of all subjects; falls back to it if the chosen subject was deleted.
  const selected = picked && subjectList.some((s) => s._id === picked) ? picked : ALL;
  const subject = subjectList.find((s) => s._id === selected) ?? null;

  const counts: Counts = useMemo(() => {
    const m: Counts = new Map();
    for (const { w } of items) {
      const id = w.subject?._id;
      if (!id || w.status === "done") continue;
      const c = m.get(id) ?? { open: 0, overdue: 0 };
      m.set(id, { open: c.open + 1, overdue: c.overdue + (w.overdue ? 1 : 0) });
    }
    return m;
  }, [items]);

  const inSubject = items.filter((i) => selected === ALL || i.w.subject?._id === selected);
  const ofKind = inSubject.filter((i) => kind === "all" || i.kind === kind);
  const open = ofKind.filter((i) => i.w.status !== "done").sort((a, b) => a.w.dueDate.localeCompare(b.w.dueDate));
  const done = ofKind.filter((i) => i.w.status === "done").sort((a, b) => b.w.dueDate.localeCompare(a.w.dueDate));
  const labQuestions = inSubject.reduce((s, i) => (i.kind === "lab" ? { done: s.done + i.w.progress.done, total: s.total + i.w.progress.total } : s), { done: 0, total: 0 });

  const refresh = () => {
    assignments.reload();
    labs.reload();
  };
  const subjectsChanged = () => {
    subjects.reload();
    usage.reload();
  };
  const close = () => setEditing(null);
  const loading = !subjects.data || !assignments.data || !labs.data;
  const error = subjects.error || assignments.error || labs.error;

  async function deleteSubject(s: Subject) {
    if (!confirm(`Delete the subject "${s.name}"?`)) return;
    try {
      await api(`/subjects/${s._id}`, { method: "DELETE" });
      toast.success(`Deleted ${s.name}`);
      setPicked(ALL);
      subjectsChanged();
    } catch (err) {
      toast.error((err as Error).message); // still has assignments or labs
    }
  }

  const list = (rows: Item[]) => (
    <ul className="space-y-3">
      {rows.map((i) =>
        i.kind === "lab" ? (
          <LabItem key={i.w._id} lab={i.w} num={numbers.get(i.w._id)} showSubject={selected === ALL} onEdit={() => setEditing({ type: "lab", item: i.w })} onChanged={refresh} />
        ) : (
          <AssignmentItem key={i.w._id} a={i.w} showSubject={selected === ALL} onEdit={() => setEditing({ type: "assignment", item: i.w })} onChanged={refresh} />
        ),
      )}
    </ul>
  );

  const noSubjects = !loading && subjectList.length === 0;
  const counted = (k: Kind) => inSubject.filter((i) => (k === "all" || i.kind === k) && (show === "all" || (show === "done") === (i.w.status === "done"))).length;

  return (
    <>
      <PageHeader
        title="Assignments"
        action={
          !noSubjects && (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setEditing({ type: "lab", item: null })} disabled={loading}><Plus className="size-4" aria-hidden />New lab report</Button>
              <Button onClick={() => setEditing({ type: "assignment", item: null })} disabled={loading}><Plus className="size-4" aria-hidden />New assignment</Button>
            </div>
          )
        }
      />
      {error && <div className="mb-4"><ErrorNote message={error} onRetry={() => { subjectsChanged(); refresh(); }} /></div>}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr]"><Skeleton className="h-64" /><div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div></div>
      ) : noSubjects ? (
        <Card>
          <Empty
            icon={BookOpen}
            title="Add your first subject"
            action={<Button onClick={() => setEditing({ type: "subject", subject: null })}><Plus className="size-4" aria-hidden />Add subject</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr]">
          <SubjectRail subjects={subjectList} usage={usage.data?.data} counts={counts} selected={selected} onSelect={setPicked} onAdd={() => setEditing({ type: "subject", subject: null })} />

          <section aria-label={subject ? `${subject.name} assignments` : "All assignments"} className="min-w-0">
            <div className="mb-5 rounded-xl border border-line bg-surface p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {subject?.semester && <p className="text-sm text-muted">{semLabel(subject.semester)}</p>}
                  <h2 className="text-xl font-semibold tracking-tight">{subject?.name ?? "All subjects"}</h2>
                </div>
                {subject && (
                  <div className="flex shrink-0">
                    <Button size="sm" variant="ghost" onClick={() => setEditing({ type: "subject", subject })} aria-label={`Edit subject ${subject.name}`} title="Edit subject"><Pencil className="size-4" aria-hidden /></Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteSubject(subject)} aria-label={`Delete subject ${subject.name}`} title="Delete subject" className="hover:text-bad"><Trash2 className="size-4" aria-hidden /></Button>
                  </div>
                )}
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-4 border-t border-line pt-4">
                <div><dt className="text-xs text-muted">Open</dt><dd className="num text-lg font-semibold">{inSubject.filter((i) => i.w.status !== "done").length}</dd></div>
                <div>
                  <dt className="text-xs text-muted">Overdue</dt>
                  <dd className={`num text-lg font-semibold ${inSubject.some((i) => i.w.overdue) ? "text-bad" : ""}`}>{inSubject.filter((i) => i.w.overdue).length}</dd>
                </div>
                <div><dt className="text-xs text-muted">Questions done</dt><dd className="num text-lg font-semibold">{labQuestions.done}<span className="text-sm font-normal text-muted"> of {labQuestions.total}</span></dd></div>
              </dl>
            </div>

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <Segmented label="Kind of work" value={kind} onChange={setKind} options={[
                { value: "all", label: "All", count: counted("all") },
                { value: "assignment", label: "Assignments", count: counted("assignment") },
                { value: "lab", label: "Lab reports", count: counted("lab") },
              ]} />
              <Segmented label="Show" value={show} onChange={setShow} options={[{ value: "open", label: "Open" }, { value: "done", label: "Completed" }, { value: "all", label: "Everything" }]} />
            </div>

            {(() => {
              const rows = show === "open" ? open : show === "done" ? done : [...open, ...done];
              if (rows.length) {
                return show === "all" && open.length && done.length ? (
                  <div className="space-y-6">
                    {list(open)}
                    <div><h3 className="mb-3 text-sm font-semibold text-muted">Completed</h3>{list(done)}</div>
                  </div>
                ) : list(rows);
              }
              return (
                <Card>
                  {inSubject.length === 0 ? (
                    <Empty
                      icon={ClipboardList}
                      title={subject ? `Nothing in ${subject.name} yet` : "Nothing here yet"}
                      action={
                        <div className="flex flex-wrap justify-center gap-2">
                          <Button variant="secondary" onClick={() => setEditing({ type: "lab", item: null })}><Plus className="size-4" aria-hidden />New lab report</Button>
                          <Button onClick={() => setEditing({ type: "assignment", item: null })}><Plus className="size-4" aria-hidden />New assignment</Button>
                        </div>
                      }
                    />
                  ) : show === "open" ? (
                    <Empty icon={ClipboardList} title="All caught up"  />
                  ) : (
                    <Empty icon={ClipboardList} title="Nothing completed yet" />
                  )}
                </Card>
              );
            })()}
          </section>
        </div>
      )}

      {usage.data?.data.limit != null && usage.data.data.used >= usage.data.data.limit && (
        <p className="mt-4 text-sm text-muted lg:hidden">
          Free plan limit of {usage.data.data.limit} subjects reached. <Link href="/upgrade" className="font-medium text-accent underline-offset-4 hover:underline">Premium</Link> allows unlimited subjects.
        </p>
      )}

      {editing?.type === "subject" && (
        <SubjectDialog initial={editing.subject} subjects={subjectList} plan={usage.data?.data.plan} onClose={close} onSaved={(s) => { close(); subjectsChanged(); setPicked(s._id); }} />
      )}
      {editing?.type === "assignment" && (
        <AssignmentDialog initial={editing.item} subjects={subjectList} subject={subject?._id ?? ""} onClose={close} onSaved={() => { close(); refresh(); }} />
      )}
      {editing?.type === "lab" && <LabDialog initial={editing.item} subjects={subjectList} subject={subject?._id ?? ""} onClose={close} onSaved={() => { close(); refresh(); }} />}
    </>
  );
}

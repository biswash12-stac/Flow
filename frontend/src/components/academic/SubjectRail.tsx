"use client";
import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { Subject, SubjectUsage } from "@/lib/types";
import { semLabel } from "@/lib/academic";
import { Badge, Button, Dialog, Field, Input, Select } from "../ui";

const NONE = "No semester";

export const ALL = "all";
export type Counts = Map<string, { open: number; overdue: number }>;

const SEMESTERS = Array.from({ length: 8 }, (_, i) => String(i + 1));

/**
 * Add or edit a subject: semester first, then the subject. On Free every subject lives in one semester
 * workspace (the server enforces it), so once one exists the semester is fixed to it.
 */
export function SubjectDialog({
  initial,
  subjects,
  plan,
  onClose,
  onSaved,
}: {
  initial: Subject | null;
  subjects: Subject[];
  plan?: "free" | "pro";
  onClose: () => void;
  onSaved: (s: Subject) => void;
}) {
  const locked = plan === "pro" ? undefined : subjects.find((s) => s.semester && s._id !== initial?._id)?.semester;
  const [form, setForm] = useState({ semester: initial?.semester || locked || "", name: initial?.name ?? "" });
  const [busy, setBusy] = useState(false);
  // Older subjects may hold free text ("Semester 6"); keep it selectable.
  const options = form.semester && !SEMESTERS.includes(form.semester) ? [form.semester, ...SEMESTERS] : SEMESTERS;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api<{ data: Subject }>(initial ? `/subjects/${initial._id}` : "/subjects", {
        method: initial ? "PUT" : "POST",
        body: JSON.stringify(form),
      });
      toast.success(initial ? "Subject updated" : `Added ${data.name}`);
      onSaved(data);
    } catch (err) {
      toast.error((err as Error).message); // duplicate name, plan limit, one semester on Free
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title={initial ? "Edit subject" : "Add subject"}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Semester">
          {(id) => (
            <>
              <Select
                id={id}
                required
                disabled={!!locked}
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
              >
                <option value="" disabled>
                  Choose a semester
                </option>
                {options.map((s) => (
                  <option key={s} value={s}>
                    {SEMESTERS.includes(s) ? `Semester ${s}` : s}
                  </option>
                ))}
              </Select>
              {locked && (
                <p className="mt-1.5 text-xs text-muted">
                  Free plan has one semester workspace.{" "}
                  <Link href="/upgrade" className="font-medium text-accent underline-offset-4 hover:underline">
                    Premium
                  </Link>{" "}
                  adds more.
                </p>
              )}
            </>
          )}
        </Field>
        <Field label="Subject">
          {(id) => (
            <Input
              id={id}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              maxLength={40}
              placeholder="e.g. Java Programming"
            />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={!form.name.trim() || !form.semester}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

const bySemester = (subjects: Subject[]) => {
  const groups = new Map<string, Subject[]>();
  for (const s of [...subjects].sort((a, b) => a.name.localeCompare(b.name))) {
    const key = s.semester || NONE;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups].sort(([a], [b]) =>
    a === NONE ? 1 : b === NONE ? -1 : a.localeCompare(b, undefined, { numeric: true })
  );
};

/**
 * Delete an entire semester workspace (all subjects in it).
 * Confirms first, then calls DELETE /subjects/semester/:semester.
 * Skips "No semester" pseudo-group (delete subjects individually for those).
 */
function DeleteSemesterButton({ semester, count, onDeleted }: { semester: string; count: number; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);

  if (semester === NONE) return null;

  async function handleDelete() {
    const label = semLabel(semester);
    const ok = window.confirm(
      `Delete the ${label} workspace?\n\nThis removes ${count} subject${count === 1 ? "" : "s"} in it. You can create a new workspace afterwards.\n\nThis cannot be undone.`
    );
    if (!ok) return;

    setBusy(true);
    try {
      await api(`/subjects/semester/${encodeURIComponent(semester)}`, { method: "DELETE" });
      toast.success(`${label} workspace deleted`);
      onDeleted();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={busy}
      aria-label={`Delete ${semLabel(semester)} workspace`}
      title="Delete this semester workspace"
      className="press rounded p-1 text-faint hover:bg-bad/10 hover:text-bad disabled:opacity-50"
    >
      <Trash2 className="size-3.5" aria-hidden />
    </button>
  );
}

/** Subject navigation: a semester-grouped list on desktop, a picker on small screens. */
export function SubjectRail({
  subjects,
  usage,
  counts,
  selected,
  onSelect,
  onAdd,
  onSemesterDeleted,
}: {
  subjects: Subject[];
  usage: SubjectUsage | undefined;
  counts: Counts;
  selected: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  /** Called after a semester workspace is deleted so the parent can refetch. */
  onSemesterDeleted?: () => void;
}) {
  const atLimit = !!usage && usage.limit !== null && usage.used >= usage.limit;
  const totalOpen = [...counts.values()].reduce((s, c) => s + c.open, 0);

  const item = (id: string, label: string, c?: { open: number; overdue: number }) => {
    const active = selected === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => onSelect(id)}
        aria-current={active ? "true" : undefined}
        className={`press flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
          active ? "bg-mocha-soft font-semibold text-mocha ring-1 ring-mocha/25" : "text-muted hover:bg-surface/70 hover:text-ink"
        }`}
      >
        <span className="truncate">{label}</span>
        {c && c.open > 0 && (
          <span className={`num shrink-0 text-xs ${c.overdue ? "font-semibold text-bad" : "text-faint"}`}>
            {c.overdue ? `${c.overdue} late` : c.open}
          </span>
        )}
      </button>
    );
  };

  const refetch = onSemesterDeleted ?? (() => window.location.reload());
  const groups = bySemester(subjects);

  return (
    <>
      {/* Mobile picker */}
      <div className="flex items-end gap-2 lg:hidden">
        <label className="flex-1 text-sm">
          <span className="mb-1.5 block font-medium">Subject</span>
          <Select value={selected} onChange={(e) => onSelect(e.target.value)}>
            <option value={ALL}>All subjects</option>
            {groups.map(([sem, list]) => (
              <optgroup key={sem} label={sem === NONE ? sem : semLabel(sem)}>
                {list.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </label>
        <Button variant="secondary" onClick={onAdd} disabled={atLimit} aria-label="Add subject">
          <Plus className="size-4" aria-hidden />
        </Button>
      </div>

      {/* Mobile: delete current semester (only if the selected subject's semester has >0 subjects) */}
      {(() => {
        const current = subjects.find((s) => s._id === selected);
        if (!current?.semester || current.semester === NONE) return null;
        const count = subjects.filter((s) => s.semester === current.semester).length;
        return (
          <div className="mt-2 flex items-center justify-end gap-2 text-xs text-faint lg:hidden">
            <span>
              {semLabel(current.semester)} workspace · {count} subject{count === 1 ? "" : "s"}
            </span>
            <DeleteSemesterButton semester={current.semester} count={count} onDeleted={refetch} />
          </div>
        );
      })()}

      {/* Desktop rail */}
      <nav aria-label="Subjects" className="hidden lg:block">
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <h2 className="text-sm font-semibold">Subjects</h2>
          {usage && <Badge tone={atLimit ? "warn" : "neutral"}>{usage.limit === null ? `${usage.used}` : `${usage.used} of ${usage.limit}`}</Badge>}
        </div>
        {item(ALL, "All subjects", { open: totalOpen, overdue: 0 })}
        {groups.map(([sem, list]) => (
          <div key={sem} className="mt-4">
            <div className="mb-1 flex items-center justify-between gap-2 px-3">
              <h3 className="text-xs font-medium text-faint">{sem === NONE ? sem : semLabel(sem)}</h3>
              <DeleteSemesterButton semester={sem} count={list.length} onDeleted={refetch} />
            </div>
            <div className="space-y-0.5">{list.map((s) => item(s._id, s.name, counts.get(s._id)))}</div>
          </div>
        ))}
        <Button size="sm" variant="secondary" onClick={onAdd} disabled={atLimit} className="mt-4 w-full">
          <Plus className="size-4" aria-hidden />
          Add subject
        </Button>
        {atLimit && (
          <p className="mt-2 px-1 text-xs text-muted">
            Free plan limit reached.{" "}
            <Link href="/upgrade" className="font-medium text-accent underline-offset-4 hover:underline">
              Premium
            </Link>{" "}
            allows unlimited subjects.
          </p>
        )}
      </nav>
    </>
  );
}
"use client";
import { CalendarClock, Check, Pencil, Plus, Target, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge, Button, Card, Dialog, Empty, ErrorNote, Field, Input, PageHeader, Progress, Segmented, Select, Skeleton } from "@/components/ui";
import { api, type Page } from "@/lib/api";
import { day, todayISO } from "@/lib/format";
import { amount, CATEGORY_ORDER, daysLeft, GOAL_TYPES, pace, typeOf } from "@/lib/goals";
import type { Goal, GoalCategory } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { useArrival } from "@/lib/useArrival";

type Show = "active" | "completed" | "all";
type Editing = { goal: Goal | null } | null;

const deadlineText = (g: Goal) => {
  if (g.status !== "active") return day(g.deadline);
  const d = daysLeft(g.deadline);
  return d < 0 ? `Overdue by ${-d} day${d === -1 ? "" : "s"}` : d === 0 ? "Due today" : d === 1 ? "1 day left" : `${d} days left`;
};

async function save(path: string, method: string, body: object, ok: string) {
  try {
    await api(path, { method, body: JSON.stringify(body) });
    toast.success(ok);
    return true;
  } catch (e) {
    toast.error((e as Error).message);
    return false;
  }
}

/** New or edit. A new goal starts by choosing what it is about, which sets sensible units and hints. */
function GoalDialog({ goal, onClose, onSaved }: { goal: Goal | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    category: (goal?.category ?? "") as GoalCategory | "",
    title: goal?.title ?? "",
    targetValue: goal?.targetValue ? String(goal.targetValue) : "",
    currentValue: goal ? String(goal.currentValue) : "",
    unit: goal?.unit ?? "",
    deadline: goal?.deadline.slice(0, 10) ?? "",
  });
  const [busy, setBusy] = useState(false);
  const t = form.category ? GOAL_TYPES[form.category] : null;
  const savings = form.category === "savings";

  if (!t) {
    return (
      <Dialog open onClose={onClose} title="What is this goal about?">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {CATEGORY_ORDER.map((c) => {
            const { label, icon: Icon } = GOAL_TYPES[c];
            return (
              <button
                key={c}
                type="button"
                onClick={() => setForm({ ...form, category: c, unit: GOAL_TYPES[c].unit || GOAL_TYPES[c].units?.[0] || "" })}
                className="press flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-line bg-surface px-3 py-5 text-sm font-medium transition-colors hover:border-mocha/40 hover:bg-mocha-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                <span className="grid size-10 place-items-center rounded-lg bg-side text-gold" aria-hidden><Icon className="size-5" /></span>
                {label}
              </button>
            );
          })}
        </div>
      </Dialog>
    );
  }

  // Fixed-unit types (books, Rs, chapters, lessons) always save their own unit.
  const unitToSave = t.units || !t.unit ? form.unit : t.unit;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const target = t!.target ? Number(form.targetValue) : null;
    const current = t!.done ? Number(form.currentValue || 0) : 0;
    const ok = await save(goal ? `/goals/${goal._id}` : "/goals", goal ? "PUT" : "POST", {
      category: form.category,
      title: form.title,
      targetValue: target,
      currentValue: current,
      unit: unitToSave,
      deadline: form.deadline,
      // With a target, status follows progress (reaching it completes, dropping below reopens).
      // Without one, the goal is completed by its own button, so editing keeps the status.
      status: target ? (current >= target ? "completed" : "active") : goal?.status ?? "active",
    }, goal ? "Goal updated" : "Goal added");
    setBusy(false);
    if (ok) onSaved();
  }

  const Icon = t.icon;
  return (
    <Dialog open onClose={onClose} title={goal ? "Edit goal" : `New ${t.label.toLowerCase()} goal`}>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-lg bg-soft px-3 py-2 text-sm">
          <span className="inline-flex items-center gap-2 font-medium"><Icon className="size-4 text-mocha" aria-hidden />{t.label}</span>
          <button type="button" onClick={() => setForm({ ...form, category: "" })} className="cursor-pointer text-accent underline-offset-4 hover:underline">Change</button>
        </div>
        <Field label={t.name ?? "Goal"}>{(id) => <Input id={id} required maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={t.title} />}</Field>
        {(t.target || t.done) && (
          <div className="grid grid-cols-2 gap-3">
            {t.target && (
              <Field label={t.target}>
                {(id) => <Input id={id} type="number" min={0.01} step="any" required inputMode="decimal" value={form.targetValue} onChange={(e) => setForm({ ...form, targetValue: e.target.value })} placeholder={savings ? "e.g. 60000" : "e.g. 10"} />}
              </Field>
            )}
            {t.done && (
              <Field label={t.done}>
                {(id) => <Input id={id} type="number" min={0} step="any" inputMode="decimal" value={form.currentValue} onChange={(e) => setForm({ ...form, currentValue: e.target.value })} placeholder="0" />}
              </Field>
            )}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          {t.units ? (
            <Field label="Measured in">
              {(id) => <Select id={id} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>{t.units!.map((u) => <option key={u} value={u}>{u}</option>)}</Select>}
            </Field>
          ) : !t.unit && t.target ? (
            <Field label="Measured in">{(id) => <Input id={id} maxLength={20} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="e.g. hours" />}</Field>
          ) : null}
          <Field label="Finish by">{(id) => <Input id={id} type="date" required min={goal ? undefined : todayISO()} value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />}</Field>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>{goal ? "Save" : "Add goal"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Log progress in the goal's own terms: money saved, books read, km run. */
function ProgressForm({ goal, onDone }: { goal: Goal; onDone: () => void }) {
  const [add, setAdd] = useState("");
  const [busy, setBusy] = useState(false);
  const savings = goal.category === "savings" || goal.unit === "Rs";
  const quick = savings ? [500, 1000, 5000] : goal.targetValue ? [1, 5] : [10, 25];
  const next = goal.currentValue + Number(add || 0);

  async function submit(n: number) {
    if (!(n > 0)) return;
    setBusy(true);
    const total = goal.currentValue + n;
    const done = goal.targetValue != null && total >= goal.targetValue;
    const ok = await save(`/goals/${goal._id}`, "PUT", { currentValue: total, ...(done ? { status: "completed" } : {}) }, done ? `Goal reached: ${goal.title}` : `Added ${amount(goal, n)}`);
    setBusy(false);
    if (ok) onDone();
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(Number(add)); }} className="mt-4 space-y-2 border-t border-line pt-4">
      <div className="flex gap-2">
        <Input type="number" min={0.01} step="any" inputMode="decimal" autoFocus aria-label={`Add to ${goal.title}`} value={add} onChange={(e) => setAdd(e.target.value)} placeholder={savings ? "Amount saved (Rs)" : `How many ${goal.unit || "more"}`} className="h-10" />
        <Button type="submit" size="sm" loading={busy} disabled={!(Number(add) > 0)} className="h-10">Add</Button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {quick.map((q) => (
          <button key={q} type="button" disabled={busy} onClick={() => submit(q)} className="press h-7 cursor-pointer rounded-md border border-line px-2 text-xs font-medium text-muted hover:border-mocha/40 hover:text-ink">
            +{savings ? q.toLocaleString("en-IN") : q}
          </button>
        ))}
        {Number(add) > 0 && <span className="num ml-auto text-xs text-muted">New total {amount(goal, next)}</span>}
      </div>
    </form>
  );
}

function GoalCard({ goal, onEdit, onChanged }: { goal: Goal; onEdit: () => void; onChanged: () => void }) {
  const [logging, setLogging] = useState(false);
  const t = typeOf(goal);
  const Icon = t.icon;
  const active = goal.status === "active";
  const late = active && daysLeft(goal.deadline) < 0;
  const hint = pace(goal);
  const finish = async () => (await save(`/goals/${goal._id}`, "PUT", { status: "completed" }, `Goal reached: ${goal.title}`)) && onChanged();
  const remove = async () => confirm(`Delete the goal "${goal.title}"?`) && (await save(`/goals/${goal._id}`, "DELETE", {}, "Goal deleted")) && onChanged();

  return (
    <li className={`flex flex-col rounded-xl border border-line bg-surface p-5 shadow-card ${goal.status === "abandoned" ? "opacity-70" : ""}`}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-side text-gold" aria-hidden><Icon className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted">{t.label}</p>
          <h3 className="font-semibold text-balance">{goal.title}</h3>
        </div>
        <div className="flex shrink-0">
          <Button size="sm" variant="ghost" className="px-2" onClick={onEdit} aria-label={`Edit ${goal.title}`} title="Edit"><Pencil className="size-4" aria-hidden /></Button>
          <Button size="sm" variant="ghost" className="px-2 hover:text-bad" onClick={remove} aria-label={`Delete ${goal.title}`} title="Delete"><Trash2 className="size-4" aria-hidden /></Button>
        </div>
      </div>

      {goal.targetValue ? (
        <>
          <div className="mt-5 flex items-end justify-between gap-3">
            <p className="num text-sm text-muted"><span className="text-lg font-semibold text-ink">{amount(goal, goal.currentValue)}</span> of {amount(goal, goal.targetValue)}</p>
            <span className="num text-sm font-semibold">{goal.percent}%</span>
          </div>
          <div className="mt-2"><Progress value={goal.percent} tone={goal.status === "completed" ? "good" : "accent"} label={`${goal.title} progress`} /></div>
        </>
      ) : t.done ? (
        <p className="num mt-5 text-sm text-muted"><span className="text-lg font-semibold text-ink">{amount(goal, goal.currentValue)}</span> read</p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {goal.status === "completed" ? <Badge tone="good">Completed</Badge> : goal.status === "abandoned" ? <Badge>Stopped</Badge> : null}
        <span className={`num inline-flex items-center gap-1.5 ${late ? "font-medium text-bad" : goal.nearingDeadline ? "font-medium text-warn" : "text-muted"}`}>
          <CalendarClock className="size-3.5" aria-hidden />{deadlineText(goal)}
        </span>
      </div>
      {hint && <p className="num mt-1.5 text-sm text-ink">{hint}</p>}

      {active && (logging ? (
        <ProgressForm goal={goal} onDone={() => { setLogging(false); onChanged(); }} />
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {!goal.targetValue && t.finish && (
            <Button size="sm" onClick={finish}><Check className="size-4" aria-hidden />{t.finish}</Button>
          )}
          {(goal.targetValue || t.done) && (
            <Button variant="secondary" size="sm" onClick={() => setLogging(true)}><Plus className="size-4" aria-hidden />{t.done && !goal.targetValue ? "Add pages" : "Add progress"}</Button>
          )}
        </div>
      ))}
    </li>
  );
}

export default function GoalsPage() {
  // shortcut: loads up to 100 goals, plenty for one student; page through the API if that changes.
  const goals = useApi<Page<Goal>>("/goals?limit=100");
  const [type, setType] = useState<GoalCategory | "all">("all");
  const [show, setShow] = useState<Show>("active");
  const [editing, setEditing] = useState<Editing>(null);
  useArrival("new", () => setEditing({ goal: null }));

  const all = useMemo(() => goals.data?.data ?? [], [goals.data]);
  const visible = all.filter((g) => (type === "all" || (g.category ?? "other") === type) && (show === "all" || (show === "active" ? g.status === "active" : g.status !== "active")));
  const used = CATEGORY_ORDER.filter((c) => all.some((g) => (g.category ?? "other") === c));

  return (
    <>
      <PageHeader title="Goals" action={<Button onClick={() => setEditing({ goal: null })}><Plus className="size-4" aria-hidden />New goal</Button>} />
      {goals.error && <div className="mb-4"><ErrorNote message={goals.error} onRetry={goals.reload} /></div>}

      {!goals.data ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-52" />)}</div>
      ) : all.length === 0 ? (
        <Card>
          <Empty
            icon={Target}
            title="Set your first goal"
            hint="Saving money, finishing a subject, learning a skill, a fitness target or a reading list."
            action={<Button onClick={() => setEditing({ goal: null })}><Plus className="size-4" aria-hidden />New goal</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            {used.length > 1 ? (
              <div className="max-w-full overflow-x-auto">
                <Segmented label="Goal type" value={type} onChange={setType} options={[{ value: "all", label: "All" }, ...used.map((c) => ({ value: c, label: GOAL_TYPES[c].label }))]} />
              </div>
            ) : <span />}
            <Segmented label="Show" value={show} onChange={setShow} options={[{ value: "active", label: "Active" }, { value: "completed", label: "Finished" }, { value: "all", label: "All" }]} />
          </div>
          {visible.length === 0 ? (
            <Card><Empty icon={Target} title={show === "active" ? "No active goals here" : "Nothing here yet"} /></Card>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visible.map((g) => <GoalCard key={g._id} goal={g} onEdit={() => setEditing({ goal: g })} onChanged={goals.reload} />)}
            </ul>
          )}
        </>
      )}

      {editing && <GoalDialog goal={editing.goal} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); goals.reload(); }} />}
    </>
  );
}

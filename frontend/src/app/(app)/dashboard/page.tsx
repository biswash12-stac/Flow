"use client";
import { CheckSquare, Dumbbell, Plus, Target, Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Badge, Card, CardHeader, Empty, ErrorNote, Progress, Skeleton, Stat } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { KindTag } from "@/components/academic/WorkItems";
import { dueInfo, labNumbers } from "@/lib/academic";
import type { Page } from "@/lib/api";
import { money, shortDay, title } from "@/lib/format";
import type { Expense, Goal, LabReport, Work, Workout } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type Dash = {
  today: { expenses: Expense[]; total: number };
  week: { workouts: Workout[]; sessions: number; minutes: number };
  upcomingAssignments: Work[];
  activeGoals: Goal[];
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

const More = ({ href }: { href: string }) => <Link href={href} className="text-sm font-medium text-accent underline-offset-4 hover:underline">View all</Link>;

const Quick = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="press inline-flex h-10 items-center gap-2 rounded-lg bg-gold px-3.5 text-sm font-medium text-side transition-colors hover:bg-gold-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
    <Plus className="size-4" aria-hidden />{children}
  </Link>
);

export default function DashboardPage() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<{ data: Dash }>("/dashboard");
  // shortcut: numbers lab reports from the first 100; plenty for one student.
  const labs = useApi<Page<LabReport>>("/lab-reports?limit=100");
  const numbers = useMemo(() => labNumbers(labs.data?.data ?? []), [labs.data]);
  const d = data?.data;
  const overdue = d?.upcomingAssignments.filter((a) => a.overdue).length ?? 0;
  const avgGoal = d?.activeGoals.length ? Math.round(d.activeGoals.reduce((s, g) => s + g.percent, 0) / d.activeGoals.length) : 0;

  return (
    <>
      <header className="mb-6 rounded-2xl bg-side px-6 py-6 text-side-ink sm:px-8 sm:py-7">
        <p className="text-sm text-side-muted">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-semibold tracking-tight">{greeting()}, {user?.name.split(" ")[0]}</h1>
        <nav aria-label="Quick add" className="mt-5 flex flex-wrap gap-2">
          <Quick href="/assignments?new">Assignment</Quick>
          <Quick href="/expenses?new">Transaction</Quick>
          <Quick href="/fitness?new">Workout</Quick>
        </nav>
      </header>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {loading && !d ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>
      ) : d && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon={CheckSquare} href="/assignments" label="Due next" value={d.upcomingAssignments.length} sub={overdue ? `${overdue} overdue` : "None overdue"} tone={overdue ? "bad" : undefined} />
            <Stat icon={Wallet} href="/expenses" label="Spent today" value={money(d.today.total)} sub={`${d.today.expenses.length} expense${d.today.expenses.length === 1 ? "" : "s"}`} />
            <Stat icon={Dumbbell} href="/fitness" label="Workouts this week" value={d.week.sessions} sub={`${d.week.minutes} minutes`} />
            <Stat icon={Target} href="/goals" label="Goal progress" value={`${avgGoal}%`} sub={`${d.activeGoals.length} active goal${d.activeGoals.length === 1 ? "" : "s"}`} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Coming up" action={<More href="/assignments" />} />
              {d.upcomingAssignments.length === 0 ? <Empty title="You're all caught up" /> : (
                <ul className="divide-y divide-line">
                  {d.upcomingAssignments.map((a) => {
                    const due = dueInfo(a.dueDate, a.status === "done", a.overdue);
                    return (
                      <li key={a._id} className="flex items-center justify-between gap-3 px-5 py-3">
                        <div className="min-w-0">
                          <div className="flex min-w-0 items-center gap-2"><KindTag kind={a.kind} n={numbers.get(a._id)} /><p className="min-w-0 truncate font-medium">{a.title}</p></div>
                          <p className="mt-0.5 text-sm text-muted">
                            {a.subject?.name ?? "No subject"}
                            {a.kind === "lab" && a.progress.total > 0 && <> · <span className="num">{a.progress.done} of {a.progress.total} questions</span></>}
                          </p>
                        </div>
                        <span className={`num shrink-0 text-sm ${due.tone === "bad" ? "font-medium text-bad" : due.tone === "warn" ? "font-medium text-warn" : "text-muted"}`}>{due.text}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader title="Active goals" action={<More href="/goals" />} />
              {d.activeGoals.length === 0 ? <Empty title="No active goals" /> : (
                <ul className="divide-y divide-line">
                  {d.activeGoals.map((g) => (
                    <li key={g._id} className="space-y-2 px-5 py-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <p className="truncate font-medium">{g.title}</p>
                        {g.nearingDeadline ? <Badge tone="warn">Due {shortDay(g.deadline)}</Badge> : <span className="num text-sm text-muted">{g.percent}%</span>}
                      </div>
                      <Progress value={g.percent} label={`${g.title} progress`} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader title="Today's expenses" action={<More href="/expenses" />} />
              {d.today.expenses.length === 0 ? <Empty title="Nothing spent today" /> : (
                <ul className="divide-y divide-line">
                  {d.today.expenses.map((e) => (
                    <li key={e._id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{e.note || title(e.category)}</p>
                        <p className="text-sm text-muted">{title(e.category)}</p>
                      </div>
                      <span className="num font-medium">{money(e.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader title="This week's workouts" action={<More href="/fitness" />} />
              {d.week.workouts.length === 0 ? <Empty title="No workouts yet this week" /> : (
                <ul className="divide-y divide-line">
                  {d.week.workouts.map((w) => (
                    <li key={w._id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div>
                        <p className="font-medium">{title(w.type)}</p>
                        <p className="num text-sm text-muted">{shortDay(w.date)}</p>
                      </div>
                      <span className="num">{w.duration} min</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

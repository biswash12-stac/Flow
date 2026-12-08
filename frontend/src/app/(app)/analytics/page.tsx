"use client";
import { MoneyReports } from "@/components/MoneyReports";
import { BarList, Card, CardHeader, Columns, Empty, Progress, Skeleton, Stat } from "@/components/ui";
import type { Goal } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const monthLabel = (p: string) => (p.includes("W") ? p.slice(5) : new Date(`${p}-01`).toLocaleDateString("en-US", { month: "short" }));

export default function AnalyticsPage() {
  const fit = useApi<{ data: { week: string; sessions: number; minutes: number }[] }>("/analytics/fitness");
  const asg = useApi<{ data: { total: number; done: number; overdue: number; completionRate: number; byMonth: { month: string; total: number; done: number }[] } }>("/analytics/assignments");
  const goals = useApi<{ data: { counts: Record<string, number>; averageProgress: number; active: Goal[] } }>("/analytics/goals");

  const loading = <Skeleton className="h-48" />;

  return (
    <>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
        <p className="mt-1 text-muted">Money reports and trends across your workouts, coursework and goals.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <MoneyReports />

        <Card>
          <CardHeader title="Workout sessions per week" />
          <div className="p-5">
            {!fit.data ? loading : fit.data.data.length === 0 ? <Empty title="No workouts in the last 12 weeks" /> : (
              <Columns items={fit.data.data.map((w) => ({ label: w.week.slice(5), value: w.sessions }))} />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Assignment completion" />
          <div className="space-y-5 p-5">
            {!asg.data ? loading : asg.data.data.total === 0 ? <Empty title="No assignments yet" /> : (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div><p className="text-sm text-muted">Completion</p><p className="num text-2xl font-semibold">{asg.data.data.completionRate}%</p></div>
                  <div><p className="text-sm text-muted">Done</p><p className="num text-2xl font-semibold">{asg.data.data.done}/{asg.data.data.total}</p></div>
                  <div><p className="text-sm text-muted">Overdue</p><p className={`num text-2xl font-semibold ${asg.data.data.overdue ? "text-bad" : ""}`}>{asg.data.data.overdue}</p></div>
                </div>
                <BarList items={asg.data.data.byMonth.map((m) => ({ label: monthLabel(m.month), value: m.total ? Math.round((m.done / m.total) * 100) : 0 }))} format={(n) => `${n}% done`} />
              </>
            )}
          </div>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-4">
            <Stat label="Average progress" value={`${goals.data?.data.averageProgress ?? 0}%`} sub="Across active goals" />
            <Stat label="Active" value={goals.data?.data.counts.active ?? 0} />
            <Stat label="Completed" value={goals.data?.data.counts.completed ?? 0} tone="good" />
            <Stat label="Abandoned" value={goals.data?.data.counts.abandoned ?? 0} />
          </div>
          {!!goals.data?.data.active.length && (
            <Card>
              <CardHeader title="Active goal progress" />
              <ul className="divide-y divide-line">
                {goals.data.data.active.map((g) => (
                  <li key={g._id} className="grid items-center gap-2 px-5 py-3 sm:grid-cols-[1fr_2fr_auto] sm:gap-6">
                    <span className="truncate font-medium">{g.title}</span>
                    <Progress value={g.percent} label={`${g.title} progress`} />
                    <span className="num text-sm text-muted">{g.percent}%</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

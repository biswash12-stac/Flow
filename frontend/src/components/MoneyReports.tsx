"use client";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { money, title, todayISO } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { PremiumLock } from "./PremiumLock";
import { BarList, Card, CardHeader, Empty, ErrorNote, Input, Skeleton } from "./ui";

type Totals = { income: number; expense: number; balance: number; count: number };
const thisMonth = () => todayISO().slice(0, 7); // local month, not UTC
const weekLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function Figures({ t }: { t: Totals }) {
  return (
    <dl className="grid grid-cols-3 gap-4">
      <div><dt className="text-sm text-muted">Income</dt><dd className="num text-2xl font-semibold text-good">{money(t.income)}</dd></div>
      <div><dt className="text-sm text-muted">Expenses</dt><dd className="num text-2xl font-semibold">{money(t.expense)}</dd></div>
      <div><dt className="text-sm text-muted">Balance</dt><dd className={`num text-2xl font-semibold ${t.balance < 0 ? "text-bad" : ""}`}>{money(t.balance)}</dd></div>
    </dl>
  );
}

/** Monthly report for every plan; weekly report and category breakdown for Premium. */
export function MoneyReports() {
  const { user } = useAuth();
  const premium = user?.plan === "pro";
  const [month, setMonth] = useState(thisMonth());
  const monthly = useApi<{ data: Totals & { month: string } }>(`/expenses/reports/monthly?month=${month}`);
  const weekly = useApi<{ data: (Totals & { weekStart: string })[] }>(premium ? "/expenses/reports/weekly?weeks=8" : null);
  const cats = useApi<{ data: { categories: { category: string; total: number }[] } }>(premium ? `/expenses/reports/categories?month=${month}` : null);

  return (
    <>
      <Card className="lg:col-span-2">
        <CardHeader
          title="Monthly report"
          action={
            <label className="flex items-center gap-2 text-sm text-muted">
              Month
              <Input type="month" value={month} max={thisMonth()} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-9 w-40" />
            </label>
          }
        />
        <div className="p-5">
          {monthly.error ? <ErrorNote message={monthly.error} onRetry={monthly.reload} /> : !monthly.data ? <Skeleton className="h-16" /> : monthly.data.data.count === 0 ? (
            <Empty title="No transactions this month" />
          ) : (
            <Figures t={monthly.data.data} />
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Weekly report (last 8 weeks)" />
        {!premium ? <PremiumLock what="The weekly report" /> : !weekly.data ? <div className="p-5"><Skeleton className="h-48" /></div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-line text-left text-xs text-muted">
                <tr><th scope="col" className="px-5 py-2 font-medium">Week of</th><th scope="col" className="px-5 py-2 text-right font-medium">Income</th><th scope="col" className="px-5 py-2 text-right font-medium">Expenses</th><th scope="col" className="px-5 py-2 text-right font-medium">Balance</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...weekly.data.data].reverse().map((w) => (
                  <tr key={w.weekStart}>
                    <td className="num px-5 py-2.5 text-muted">{weekLabel(w.weekStart)}</td>
                    <td className="num px-5 py-2.5 text-right text-good">{money(w.income)}</td>
                    <td className="num px-5 py-2.5 text-right">{money(w.expense)}</td>
                    <td className={`num px-5 py-2.5 text-right font-medium ${w.balance < 0 ? "text-bad" : ""}`}>{money(w.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title={`Spending by category, ${month}`} />
        {!premium ? <PremiumLock what="Category analytics" /> : (
          <div className="p-5">
            {!cats.data ? <Skeleton className="h-48" /> : cats.data.data.categories.length === 0 ? <Empty title="No spending this month" /> : (
              <BarList items={cats.data.data.categories.map((c) => ({ label: title(c.category), value: c.total }))} format={money} />
            )}
          </div>
        )}
      </Card>
    </>
  );
}

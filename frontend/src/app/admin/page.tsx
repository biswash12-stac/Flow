"use client";
import { Crown, UserX, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { PaymentsTable, type AdminPayment } from "@/components/admin";
import { BarList, Card, CardHeader, ErrorNote, PageHeader, Skeleton, Stat } from "@/components/ui";
import type { Page } from "@/lib/api";
import { money } from "@/lib/format";
import { useApi } from "@/lib/useApi";

type Stats = {
  users: number; admins: number; suspended: number; premium: number; newThisWeek: number;
  usage: { subjects: number; assignments: number; labReports: number; transactions: number; workouts: number; goals: number };
  payments: Partial<Record<"PENDING" | "COMPLETE" | "FAILED" | "CANCELED", number>>;
  revenue: number; completedPayments: number;
};

export default function AdminOverview() {
  const stats = useApi<{ data: Stats }>("/admin/stats");
  const recent = useApi<Page<AdminPayment>>("/admin/payments?limit=5");
  const s = stats.data?.data;

  return (
    <>
      <PageHeader title="Overview" />
      {stats.error && <div className="mb-4"><ErrorNote message={stats.error} onRetry={stats.reload} /></div>}
      {!s ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon={Users} href="/admin/users" label="Accounts" value={s.users} sub={`${s.newThisWeek} new this week`} />
            <Stat icon={Crown} href="/admin/plans" label="Premium" value={s.premium} sub={`${s.users ? Math.round((s.premium / s.users) * 100) : 0}% of accounts`} />
            <Stat icon={UserX} href="/admin/users?status=suspended" label="Suspended" value={s.suspended} tone={s.suspended ? "bad" : undefined} />
            <Stat icon={Wallet} href="/admin/payments" label="Revenue (test)" value={money(s.revenue)} sub={`${s.completedPayments} verified payment${s.completedPayments === 1 ? "" : "s"}`} tone="good" />
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_3fr]">
            <Card>
              <CardHeader title="Records by module" />
              <div className="p-5">
                <BarList
                  items={[
                    { label: "Subjects", value: s.usage.subjects },
                    { label: "Assignments", value: s.usage.assignments },
                    { label: "Lab reports", value: s.usage.labReports },
                    { label: "Transactions", value: s.usage.transactions },
                    { label: "Workouts", value: s.usage.workouts },
                    { label: "Goals", value: s.usage.goals },
                  ]}
                />
                <p className="mt-5 text-sm text-muted">
                  Payments: <span className="num">{s.payments.COMPLETE ?? 0}</span> complete, <span className="num">{s.payments.PENDING ?? 0}</span> pending,{" "}
                  <span className="num">{s.payments.CANCELED ?? 0}</span> cancelled, <span className="num">{s.payments.FAILED ?? 0}</span> failed
                </p>
              </div>
            </Card>
            <Card className="overflow-hidden">
              <CardHeader title="Recent payments" action={<Link href="/admin/payments" className="text-sm text-accent underline-offset-4 hover:underline">View all</Link>} />
              {recent.data ? <PaymentsTable payments={recent.data.data} /> : <div className="p-5"><Skeleton className="h-40" /></div>}
            </Card>
          </div>
        </>
      )}
    </>
  );
}

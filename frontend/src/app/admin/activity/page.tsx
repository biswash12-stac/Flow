"use client";
import { useState } from "react";
import { th } from "@/components/admin";
import { Card, ErrorNote, PageHeader, Pagination, Skeleton } from "@/components/ui";
import type { Page } from "@/lib/api";
import { useApi } from "@/lib/useApi";

type Person = { name: string; email: string } | null;
type Details = { from?: string; to?: { proPrice?: number; proDurationDays?: number; freeMaxSubjects?: number } | string; days?: number; amount?: number; esewaStatus?: string };
type Log = { _id: string; actor: Person; target: Person; action: string; details: Details; createdAt: string };

const describe = (l: Log) => {
  const d = l.details ?? {};
  const to = typeof d.to === "object" ? d.to : undefined;
  switch (l.action) {
    case "user.role": return `Role changed from ${d.from === "user" ? "student" : d.from} to ${d.to === "user" ? "student" : d.to}`;
    case "user.suspend": return "Account suspended";
    case "user.activate": return "Account reactivated";
    case "premium.grant": return `Premium granted for ${d.days} days`;
    case "premium.revoke": return "Premium ended early";
    case "settings.plans": return `Plan settings: Rs ${to?.proPrice} for ${to?.proDurationDays} days, Free limit ${to?.freeMaxSubjects} subjects`;
    case "payment.complete": return `eSewa payment verified (Rs ${d.amount})`;
    case "payment.failed": return `eSewa payment failed (${d.esewaStatus ?? "unknown"})`;
    case "payment.canceled": return "eSewa checkout cancelled";
    default: return l.action;
  }
};

export default function AdminActivity() {
  const [page, setPage] = useState(1);
  const logs = useApi<Page<Log>>(`/admin/audit-logs?page=${page}&limit=20`);
  return (
    <>
      <PageHeader title="Activity log" />
      {logs.error && <div className="mb-4"><ErrorNote message={logs.error} onRetry={logs.reload} /></div>}
      <Card className="overflow-hidden">
        {!logs.data ? <div className="p-5"><Skeleton className="h-60" /></div> : logs.data.data.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted">Nothing recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-soft/60 text-xs text-muted">
                <tr><th className={th}>When</th><th className={th}>By</th><th className={th}>Account</th><th className={th}>What happened</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {logs.data.data.map((l) => (
                  <tr key={l._id}>
                    <td className="num px-5 py-2.5 whitespace-nowrap text-muted">{new Date(l.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td className="px-5 py-2.5">{l.actor?.name ?? "System"}</td>
                    <td className="px-5 py-2.5">{l.target?.name ?? <span className="text-faint">None</span>}</td>
                    <td className="px-5 py-2.5">{describe(l)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {logs.data && <Pagination {...logs.data.pagination} onPage={setPage} />}
      </Card>
    </>
  );
}

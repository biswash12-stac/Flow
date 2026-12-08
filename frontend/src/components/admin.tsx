"use client";
import { Badge } from "./ui";
import { date, money } from "@/lib/format";
import type { Payment } from "@/lib/payment";

export type AdminPayment = Payment & { owner: { name: string; email: string } | null };

export const th = "px-5 py-3 font-medium";

export const PaymentBadge = ({ status }: { status: Payment["status"] }) => (
  <Badge tone={status === "COMPLETE" ? "good" : status === "FAILED" ? "bad" : status === "CANCELED" ? "neutral" : "warn"}>{status.charAt(0) + status.slice(1).toLowerCase()}</Badge>
);

export function PaymentsTable({ payments }: { payments: AdminPayment[] }) {
  if (!payments.length) return <p className="px-5 py-8 text-center text-sm text-muted">No payments yet.</p>;
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-left text-sm whitespace-nowrap">
        <thead className="border-b border-line bg-soft/60 text-xs text-muted">
          <tr>
            <th className={th}>Date</th><th className={th}>User</th><th className={th}>Amount</th>
            <th className={th}>eSewa ref</th><th className={th}>Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {payments.map((p) => (
            <tr key={p._id}>
              <td className="num px-5 py-3 text-muted">{date(p.createdAt)}</td>
              <td className="px-5 py-3">
                <span className="font-medium">{p.owner?.name ?? "Deleted user"}</span>
                {p.owner && <span className="block text-xs text-faint">{p.owner.email}</span>}
              </td>
              <td className="num px-5 py-3">{money(p.amount)}</td>
              <td className="num px-5 py-3 text-muted">{p.refId || "—"}</td>
              <td className="px-5 py-3"><PaymentBadge status={p.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

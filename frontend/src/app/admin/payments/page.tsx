"use client";
import { useState } from "react";
import { PaymentsTable, type AdminPayment } from "@/components/admin";
import { Badge, Card, ErrorNote, PageHeader, Pagination, Segmented, Skeleton } from "@/components/ui";
import type { Page } from "@/lib/api";
import { useApi } from "@/lib/useApi";

export default function AdminPayments() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const payments = useApi<Page<AdminPayment>>(`/admin/payments?page=${page}&limit=15${status ? `&status=${status}` : ""}`);
  return (
    <>
      <PageHeader
        title="Payments"
        action={<Badge tone="warn">eSewa sandbox · test money</Badge>}
      />
      <div className="mb-4 overflow-x-auto">
        <Segmented label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[
          { value: "", label: "All" }, { value: "COMPLETE", label: "Complete" }, { value: "PENDING", label: "Pending" },
          { value: "CANCELED", label: "Cancelled" }, { value: "FAILED", label: "Failed" },
        ]} />
      </div>
      {payments.error && <div className="mb-4"><ErrorNote message={payments.error} onRetry={payments.reload} /></div>}
      <Card className="overflow-hidden">
        {payments.data ? <PaymentsTable payments={payments.data.data} /> : <div className="p-5"><Skeleton className="h-60" /></div>}
        {payments.data && <Pagination {...payments.data.pagination} onPage={setPage} />}
      </Card>
    </>
  );
}

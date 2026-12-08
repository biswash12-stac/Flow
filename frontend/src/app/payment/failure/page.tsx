"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { clearPaymentKey, currentPaymentKey, type Payment } from "@/lib/payment";

// eSewa sends no signed data here, so the server asks eSewa what happened to this checkout.
export default function PaymentFailurePage() {
  const { refresh } = useAuth();
  const [status, setStatus] = useState<Payment["status"] | "unknown" | "checking">("checking");

  useEffect(() => {
    const key = currentPaymentKey();
    (key ? api<{ data: Payment }>("/payments/check", { method: "POST", body: JSON.stringify({ transactionUuid: key }) }) : Promise.reject())
      .then(({ data }) => {
        setStatus(data.status);
        if (data.status !== "PENDING") clearPaymentKey(); // the next attempt gets a fresh transaction
        if (data.status === "COMPLETE") return refresh();
      })
      .catch(() => setStatus("unknown"));
  }, [refresh]);

  const [title, body] = {
    checking: ["Checking with eSewa", "One moment."],
    CANCELED: ["Payment cancelled", "Nothing was charged. You can try again whenever you like."],
    FAILED: ["Payment failed", "eSewa reports this payment did not go through. You haven't been upgraded."],
    PENDING: ["Payment not confirmed yet", "eSewa hasn't settled this payment. Check your payment history in a minute."],
    COMPLETE: ["Payment verified", "eSewa confirmed this payment after all. Premium is now active."],
    unknown: ["Payment not completed", "We couldn't confirm anything with eSewa. You haven't been upgraded."],
  }[status];

  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="enter w-full max-w-md rounded-2xl border border-line bg-surface p-8 text-center" aria-live="polite">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-2 text-muted">{body}</p>
        <Link href="/upgrade" className="mt-6 inline-block"><Button variant="secondary">Back to upgrade</Button></Link>
      </div>
    </main>
  );
}

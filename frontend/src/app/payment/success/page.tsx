"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/format";
import { clearPaymentKey, type Payment } from "@/lib/payment";

function Verify() {
  const data = useSearchParams().get("data");
  const { refresh } = useAuth();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [fetchError, setFetchError] = useState("");
  const error = data ? fetchError : "No payment response from eSewa.";

  // Safe to run twice (Strict Mode, refresh): the server verifies idempotently.
  useEffect(() => {
    if (!data) return;
    api<{ data: Payment }>("/payments/verify", { method: "POST", body: JSON.stringify({ data }) })
      .then(({ data: p }) => {
        setPayment(p);
        if (p.status !== "PENDING") clearPaymentKey();
        return refresh();
      })
      .catch((e) => setFetchError(e.message));
  }, [data, refresh]);

  const status = error ? "error" : payment?.status ?? "checking";
  const copy = {
    checking: ["Confirming your payment", "Checking with eSewa. This takes a moment."],
    COMPLETE: ["Payment verified", `${payment ? money(payment.amount) : ""} (eSewa sandbox, test money) confirmed by eSewa. Premium is now active.`],
    PENDING: ["Payment pending", "eSewa hasn't confirmed this payment yet. Refresh this page in a minute."],
    FAILED: ["Payment failed", "eSewa reports this payment did not go through. You haven't been upgraded."],
    CANCELED: ["Payment cancelled", "eSewa has no completed payment for this checkout. You haven't been upgraded."],
    error: ["We couldn't confirm this payment", error],
  }[status];

  return (
    <div className="enter w-full max-w-md rounded-2xl border border-line bg-surface p-8 text-center" aria-live="polite">
      <h1 className={`text-xl font-semibold ${status === "COMPLETE" ? "text-good" : status === "FAILED" || status === "error" ? "text-bad" : ""}`}>{copy[0]}</h1>
      <p className="mt-2 text-muted">{copy[1]}</p>
      {payment?.refId && <p className="num mt-3 text-sm text-faint">Reference {payment.refId}</p>}
      <Link href="/upgrade" className="mt-6 inline-block"><Button variant="secondary">Back to Flow</Button></Link>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <Suspense>
        <Verify />
      </Suspense>
    </main>
  );
}

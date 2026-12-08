"use client";
import { BookOpen, Check, ChevronDown, Dumbbell, Sparkles, Wallet, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge, Button, Card, PageHeader } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { date, money } from "@/lib/format";
import { payWithEsewa } from "@/lib/payment";
import { useApi } from "@/lib/useApi";

type PlanInfo = { price: number; durationDays: number; freeMaxSubjects: number };

type Category = { title: string; icon: LucideIcon; premium: string[]; free: string };

/** What Premium adds, one card per module, with what stays free underneath. */
const categories = (freeSubjects: number | undefined): Category[] => [
  {
    title: "Academics",
    icon: BookOpen,
    premium: ["Unlimited subjects", "Notes organised by subject", "PDF upload for notes", "AI summaries and important topics"],
    free: `Free: ${freeSubjects ? `up to ${freeSubjects} subjects` : "limited subjects"}, unlimited assignments and lab reports`,
  },
  {
    title: "Money",
    icon: Wallet,
    premium: ["Weekly income and expense reports", "Category-wise spending analytics", "Charts of where your money goes"],
    free: "Free: transactions and the monthly report",
  },
  {
    title: "Fitness",
    icon: Dumbbell,
    premium: ["Estimated calories burned for every workout", "Calorie history alongside your workouts"],
    free: "Free: workouts, history and BMI",
  },
];

function PlanDetails({ freeSubjects, ref }: { freeSubjects: number | undefined; ref: React.Ref<HTMLElement> }) {
  return (
    <section ref={ref} id="premium-details" aria-labelledby="premium-details-title" className="enter mt-10 scroll-mt-6">
      <h2 id="premium-details-title" className="text-xl font-semibold tracking-tight">Premium plan in detail</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        {categories(freeSubjects).map(({ title, icon: Icon, premium, free }) => (
          <Card key={title} className="flex flex-col overflow-hidden">
            <div className="flex items-center gap-3 border-b border-line px-5 py-4">
              <span className="grid size-10 place-items-center rounded-lg bg-side text-gold" aria-hidden><Icon className="size-5" /></span>
              <h3 className="font-semibold">{title}</h3>
            </div>
            <ul className="flex-1 space-y-3 px-5 py-4 text-sm">
              {premium.map((f) => (
                <li key={f} className="flex gap-2.5">
                  <span className="mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent" aria-hidden><Check className="size-3" strokeWidth={3} /></span>
                  {f}
                </li>
              ))}
            </ul>
            <p className="border-t border-line bg-soft/50 px-5 py-3 text-xs text-muted">{free}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}

export default function UpgradePage() {
  const { user } = useAuth();
  const plan = useApi<{ data: PlanInfo }>("/payments/plan").data?.data; // display only; the server decides the real amount
  const [busy, setBusy] = useState(false);
  // Plan details stay folded away until asked for; opening them brings them into view.
  const [details, setDetails] = useState(false);
  const detailsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (details) detailsRef.current?.scrollIntoView({ block: "start" });
  }, [details]);
  const isPro = user?.plan === "pro";

  async function pay() {
    setBusy(true);
    try {
      await payWithEsewa(); // navigates away on success
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Flow Premium" />
      <div className="max-w-md">
        <Card className="p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="size-5 text-accent" aria-hidden />
            <h2 className="font-semibold">Premium plan</h2>
            {isPro && <Badge tone="good">Active</Badge>}
          </div>
          <p className="num mt-4 text-4xl font-semibold tracking-tight">{plan ? money(plan.price) : "…"}</p>
          <p className="text-sm text-muted">{plan ? `for ${plan.durationDays} days, no automatic renewal` : "Loading price"}</p>
          {isPro ? (
            <p className="mt-6 rounded-lg bg-good-soft px-3 py-2.5 text-sm text-good">Premium is active{user?.planExpiresAt ? ` until ${date(user.planExpiresAt)}` : ""}.</p>
          ) : (
            <>
              <Button onClick={pay} loading={busy} className="mt-6 w-full">Pay with eSewa</Button>
              <p className="mt-3 text-xs text-faint">
                eSewa sandbox (test money only, no real charge). Test login: eSewa ID <span className="num">9711111111</span>, password <span className="num">Test@123</span>, MPIN <span className="num">1122</span>, token <span className="num">123456</span>.
              </p>
            </>
          )}
          <button
            type="button"
            onClick={() => setDetails(!details)}
            aria-expanded={details}
            aria-controls="premium-details"
            className="mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded text-sm font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {details ? "Hide plan details" : "See Premium plan in detail"}
            <ChevronDown className={`size-4 transition-transform ${details ? "rotate-180" : ""}`} aria-hidden />
          </button>
        </Card>

      </div>

      {details && <PlanDetails ref={detailsRef} freeSubjects={plan?.freeMaxSubjects} />}
    </>
  );
}

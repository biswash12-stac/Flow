"use client";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api, type Page } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { Button, Card, CardHeader, Input } from "./ui";

// WHO adult BMI categories.
const CATEGORIES = [
  { name: "Underweight", range: "Below 18.5", max: 18.5, tone: "text-warn", fill: "bg-warn/35", soft: "bg-warn-soft" },
  { name: "Healthy weight", range: "18.5 – 24.9", max: 25, tone: "text-good", fill: "bg-good/60", soft: "bg-good-soft" },
  { name: "Overweight", range: "25 – 29.9", max: 30, tone: "text-warn", fill: "bg-warn/35", soft: "bg-warn-soft" },
  { name: "Obese", range: "30 and above", max: Infinity, tone: "text-bad", fill: "bg-bad/35", soft: "bg-bad-soft" },
];
const HEALTHY = { min: 18.5, max: 24.9 };
const SCALE = { min: 15, max: 35 };
const categoryOf = (bmi: number) => CATEGORIES.find((c) => bmi < c.max)!;
const pos = (bmi: number) => ((Math.min(SCALE.max, Math.max(SCALE.min, bmi)) - SCALE.min) / (SCALE.max - SCALE.min)) * 100;
const kg = (n: number) => `${n.toFixed(1)} kg`;

type Entry = { _id: string; weightKg: number; date: string };

/** Body Mass Index = weight (kg) / height (m)². Height is kept on the account and weight as today's entry, so it is there next time. */
export function BmiCard({ onSaved }: { onSaved?: () => void }) {
  const { user, refresh } = useAuth();
  const latest = useApi<Page<Entry>>("/weights?limit=1");
  const last = latest.data?.data[0];
  const savedHeight = user?.heightCm ?? null;
  // Inputs always start empty; the last saved result is shown beside them.
  const [v, setForm] = useState({ height: "", weight: "" });
  const [busy, setBusy] = useState(false);
  // The report stays folded away until asked for, even right after calculating.
  const [open, setOpen] = useState(false);

  async function calculate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const heightCm = Number(v.height);
      const weightKg = Number(v.weight);
      if (heightCm !== savedHeight) {
        await api("/auth/me", { method: "PATCH", body: JSON.stringify({ heightCm }) });
        await refresh();
      }
      if (weightKg !== last?.weightKg) {
        // One weight per day: today's entry is updated, otherwise a new one is added.
        const today = todayISO();
        if (last?.date.slice(0, 10) === today) await api(`/weights/${last._id}`, { method: "PUT", body: JSON.stringify({ weightKg, date: today }) });
        else await api("/weights", { method: "POST", body: JSON.stringify({ weightKg, date: today }) });
        latest.reload();
        onSaved?.();
      }
      setForm({ height: "", weight: "" });
      setOpen(false);
      toast.success("BMI calculated. Open BMI report to see it.");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const heightCm = savedHeight;
  const weight = last?.weightKg ?? null;
  const bmi = heightCm && weight ? weight / (heightCm / 100) ** 2 : null;

  return (
    <Card className="mb-6">
      <CardHeader title="Body Mass Index (BMI)" />
      <form onSubmit={calculate} className="p-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="text-sm">
            <span className="mb-1.5 block font-medium">Height (cm)</span>
            <Input type="number" min={50} max={272} step="0.1" required value={v.height} onChange={(e) => setForm({ ...v, height: e.target.value })} placeholder="e.g. 170" inputMode="decimal" />
          </label>
          <label className="text-sm">
            <span className="mb-1.5 block font-medium">Weight (kg)</span>
            <Input type="number" min={20} max={400} step="0.1" required value={v.weight} onChange={(e) => setForm({ ...v, weight: e.target.value })} placeholder="e.g. 65" inputMode="decimal" />
          </label>
          <Button type="submit" loading={busy} className="col-span-2 sm:col-span-1">Calculate BMI</Button>
        </div>
        <p className="mt-3 text-xs text-faint">BMI = weight (kg) ÷ height (m)². A general guide for adults, not medical advice.</p>
      </form>

      {bmi !== null && (
        <div className="border-t border-line">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="bmi-report"
            className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left text-sm font-medium hover:bg-soft/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
          >
            BMI report
            <ChevronDown className={`size-4 text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {open && (
            <div id="bmi-report" className="px-5 pb-5">
              <Result bmi={bmi} weight={weight!} heightCm={heightCm!} />
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function Result({ bmi, weight, heightCm }: { bmi: number; weight: number; heightCm: number }) {
  const cat = categoryOf(bmi);
  const m2 = (heightCm / 100) ** 2;
  const low = HEALTHY.min * m2;
  const high = HEALTHY.max * m2;
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="num text-[2.5rem] leading-none font-semibold tracking-tight">{bmi.toFixed(1)}</p>
        <p className={`text-lg font-semibold ${cat.tone}`}>{cat.name}</p>
        <p className="num ml-auto text-sm text-muted">{heightCm} cm · {kg(weight)}</p>
      </div>
      <p className="mt-2 text-sm text-ink">
        {weight < low ? <>Gain about <strong className="num">{kg(low - weight)}</strong> to reach a healthy weight.</>
          : weight > high ? <>Lose about <strong className="num">{kg(weight - high)}</strong> to reach a healthy weight.</>
          : <>You are at a healthy weight for your height.</>}
        <span className="num text-muted"> Healthy range: {kg(low)} – {kg(high)}.</span>
      </p>

      <div className="relative mt-5" aria-hidden>
        <div className="flex h-3 overflow-hidden rounded-full">
          {CATEGORIES.map((c, i) => {
            const from = i ? CATEGORIES[i - 1]!.max : SCALE.min;
            return <span key={c.name} className={c.fill} style={{ width: `${pos(Math.min(c.max, SCALE.max)) - pos(from)}%` }} />;
          })}
        </div>
        <span className="absolute -top-1 h-5 w-1.5 -translate-x-1/2 rounded-full bg-side ring-2 ring-surface" style={{ left: `${pos(bmi)}%` }} />
      </div>

      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="BMI categories">
        {CATEGORIES.map((c) => {
          const here = c === cat;
          return (
            <li key={c.name} aria-current={here ? "true" : undefined} className={`rounded-lg border px-3 py-2 text-sm ${here ? `${c.soft} border-transparent ring-2 ring-side` : "border-line"}`}>
              <p className={`font-medium ${here ? c.tone : "text-ink"}`}>{c.name}</p>
              <p className="num text-xs text-muted">{c.range}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

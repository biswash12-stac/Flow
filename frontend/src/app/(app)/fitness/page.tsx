"use client";
import { useMemo, useState } from "react";
import { BmiCard } from "@/components/BmiCard";
import { ResourcePage, type FieldDef, type ResourceConfig } from "@/components/ResourcePage";
import { Badge } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { day, title } from "@/lib/format";
import { useApi } from "@/lib/useApi";

const TYPES = ["running", "walking", "cycling", "gym", "yoga", "swimming", "sports", "other"] as const;
// Which extra details make sense for each exercise; yoga and sports need only the duration.
const DISTANCE = ["running", "walking", "cycling", "swimming", "other"];
const STRENGTH = ["gym", "other"];
const when = (types: string[]): FieldDef["showIf"] => (form) => types.includes(form.type ?? "");

const metrics = (m: Record<string, number> = {}) =>
  [m.distanceKm != null && `${m.distanceKm} km`, m.sets != null && `${m.sets} sets`, m.reps != null && `${m.reps} reps`, m.weightKg != null && `${m.weightKg} kg`]
    .filter(Boolean)
    .join(" · ");

const config: ResourceConfig = {
  title: "Fitness",
  path: "/workouts",
  singular: "Workout",
  fields: [
    { name: "type", label: "Exercise", type: "select", options: TYPES, required: true, half: true },
    { name: "duration", label: "Duration (min)", type: "number", required: true, half: true },
    { name: "date", label: "Date", type: "date", required: true },
    { name: "metrics.distanceKm", label: "Distance (km)", type: "number", step: "0.01", placeholder: "e.g. 5", showIf: when(DISTANCE) },
    { name: "metrics.weightKg", label: "Weight lifted (kg)", type: "number", step: "0.5", showIf: when(STRENGTH) },
    { name: "metrics.sets", label: "Sets", type: "number", half: true, showIf: when(STRENGTH) },
    { name: "metrics.reps", label: "Reps", type: "number", half: true, showIf: when(STRENGTH) },
    { name: "notes", label: "Notes", type: "textarea" },
  ],
  filters: [
    { name: "type", label: "Exercise", type: "select", options: TYPES },
    { name: "startDate", label: "From", type: "date" },
    { name: "endDate", label: "To", type: "date" },
  ],
  columns: [
    { label: "Date", render: (r) => <span className="num text-muted">{day(r.date)}</span> },
    { label: "Exercise", render: (r) => <Badge>{title(r.type)}</Badge> },
    { label: "Duration", render: (r) => <span className="num">{r.duration} min</span> },
    { label: "Details", render: (r) => metrics(r.metrics) || <span className="text-faint">—</span> },
    { label: "Notes", render: (r) => r.notes || <span className="text-faint">—</span>, className: "max-w-xs truncate" },
  ],
};

type Calories = { needsWeight: boolean; workouts: { _id: string; kcal: number | null }[] };

export default function FitnessPage() {
  const { user } = useAuth();
  const pro = user?.plan === "pro";
  const [weights, setWeights] = useState(0);
  // Premium: estimated calories as a table column. The server refuses this for Free accounts.
  const cal = useApi<{ data: Calories }>(pro ? `/workouts/calories?days=366&v=${weights}` : null);
  const reloadCal = cal.reload;

  const page = useMemo<ResourceConfig>(() => {
    const kcal = new Map(cal.data?.data.workouts.map((w) => [w._id, w.kcal]) ?? []);
    return {
      ...config,
      onSaved: pro ? reloadCal : undefined,
      columns: pro
        ? [...config.columns.slice(0, 3), {
            label: "Calories (est.)",
            render: (r) => {
              const k = kcal.get(r._id);
              return k != null ? <span className="num">~{k.toLocaleString("en-IN")} kcal</span> : <span className="text-faint">{cal.data?.data.needsWeight ? "Log weight" : "—"}</span>;
            },
          }, ...config.columns.slice(3)]
        : config.columns,
      summary: () => <BmiCard onSaved={() => setWeights((n) => n + 1)} />,
    };
  }, [pro, cal.data, reloadCal]);

  return <ResourcePage config={page} />;
}

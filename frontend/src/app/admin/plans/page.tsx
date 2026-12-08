"use client";
import { useState } from "react";
import { toast } from "sonner";
import { th } from "@/components/admin";
import { Badge, Button, Card, CardHeader, Field, Input, PageHeader, Pagination, Skeleton } from "@/components/ui";
import { api, type Page } from "@/lib/api";
import { date, money } from "@/lib/format";
import { useApi } from "@/lib/useApi";

type Settings = { proPrice: number; proDurationDays: number; freeMaxSubjects: number };
type Sub = {
  _id: string; user: { name: string; email: string } | null; startsAt: string; expiresAt: string;
  source: "payment" | "admin"; revokedAt: string | null; payment: { amount: number; refId: string } | null;
};

function SettingsForm({ initial, onSaved }: { initial: Settings; onSaved: () => void }) {
  const [form, setForm] = useState({ proPrice: String(initial.proPrice), proDurationDays: String(initial.proDurationDays), freeMaxSubjects: String(initial.freeMaxSubjects) });
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/admin/settings/plans", { method: "PUT", body: JSON.stringify(Object.fromEntries(Object.entries(form).map(([k, v]) => [k, Number(v)]))) });
      toast.success("Plan settings saved. New checkouts use them; existing Premium is unchanged.");
      onSaved();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4 p-5">
      <Field label="Premium price (Rs)">{(id) => <Input id={id} type="number" min={1} max={100000} required value={form.proPrice} onChange={(e) => setForm({ ...form, proPrice: e.target.value })} />}</Field>
      <Field label="Premium duration (days)">{(id) => <Input id={id} type="number" min={1} max={366} required value={form.proDurationDays} onChange={(e) => setForm({ ...form, proDurationDays: e.target.value })} />}</Field>
      <Field label="Free plan subject limit" hint="Existing subjects are never deleted if this goes down.">
        {(id) => <Input id={id} type="number" min={1} max={100} required value={form.freeMaxSubjects} onChange={(e) => setForm({ ...form, freeMaxSubjects: e.target.value })} />}
      </Field>
      <div className="flex justify-end"><Button type="submit" loading={busy}>Save settings</Button></div>
    </form>
  );
}

export default function AdminPlans() {
  const settings = useApi<{ data: Settings }>("/admin/settings/plans");
  const [page, setPage] = useState(1);
  const subs = useApi<Page<Sub>>(`/admin/subscriptions?page=${page}&limit=10`);
  const [now] = useState(() => Date.now());
  const loaded = settings.data?.data;

  return (
    <>
      <PageHeader title="Plans and subscriptions" />
      <div className="grid gap-6 2xl:grid-cols-[2fr_3fr]">
        <Card>
          <CardHeader title="Plan settings" />
          {!loaded ? <div className="p-5"><Skeleton className="h-48" /></div> : <SettingsForm initial={loaded} onSaved={settings.reload} />}
        </Card>
        <Card className="overflow-hidden">
          <CardHeader title="Subscription history" />
          {!subs.data ? <div className="p-5"><Skeleton className="h-48" /></div> : subs.data.data.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted">No Premium subscriptions yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="border-b border-line bg-soft/60 text-xs text-muted">
                  <tr><th className={th}>Student</th><th className={th}>Period</th><th className={th}>Source</th><th className={th}>State</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {subs.data.data.map((s) => (
                    <tr key={s._id}>
                      <td className="px-5 py-2.5"><span className="font-medium">{s.user?.name ?? "Deleted user"}</span>{s.user && <span className="block text-xs text-faint">{s.user.email}</span>}</td>
                      <td className="num px-5 py-2.5 text-muted">{date(s.startsAt)} to {date(s.expiresAt)}</td>
                      <td className="px-5 py-2.5">{s.source === "payment" ? `eSewa ${s.payment ? money(s.payment.amount) : ""}` : "Admin grant"}</td>
                      <td className="px-5 py-2.5">
                        {s.revokedAt ? <Badge tone="bad">Ended early</Badge> : new Date(s.expiresAt).getTime() > now ? <Badge tone="good">Active</Badge> : <Badge>Expired</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {subs.data && <Pagination {...subs.data.pagination} onPage={setPage} />}
        </Card>
      </div>
    </>
  );
}

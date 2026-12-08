"use client";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { th } from "@/components/admin";
import { Badge, Button, Card, Dialog, ErrorNote, Field, Input, PageHeader, Pagination, Segmented, Select, Skeleton } from "@/components/ui";
import { api, type Page } from "@/lib/api";
import { useAuth, type User } from "@/lib/auth";
import { date } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { useArrival } from "@/lib/useArrival";

type Row = User & { createdAt: string };

/** Replaces a browser prompt: pick a period, see what happens, confirm. */
function GrantDialog({ user, onClose, onGrant }: { user: Row; onClose: () => void; onGrant: (days: number) => Promise<void> }) {
  const [days, setDays] = useState("30");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onClose={onClose} title={`Grant Premium to ${user.name}`}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await onGrant(Number(days));
          setBusy(false);
        }}
      >
        <Field label="Length" hint="Recorded in the activity log. No payment is taken.">
          {(id) => (
            <Select id={id} value={days} onChange={(e) => setDays(e.target.value)}>
              {[7, 30, 90, 180, 365].map((d) => <option key={d} value={d}>{d} days</option>)}
            </Select>
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>Grant Premium</Button>
        </div>
      </form>
    </Dialog>
  );
}

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [granting, setGranting] = useState<Row | null>(null);

  // Search as you type (after a short pause); the overview links here with ?status=suspended.
  useEffect(() => {
    const t = setTimeout(() => { setSearch(q.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [q]);
  useArrival("status", (s) => (s === "active" || s === "suspended") && setStatus(s));
  const users = useApi<Page<Row>>(`/admin/users?page=${page}&limit=15&q=${encodeURIComponent(search)}&status=${status}`);

  async function run(label: string, path: string, init: RequestInit) {
    try {
      await api(path, init);
      toast.success(label);
      users.reload();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    }
  }

  const setRole = (u: Row, role: string) => run(`${u.name} is now ${role === "admin" ? "an admin" : "a student"}`, `/admin/users/${u.id}`, { method: "PATCH", body: JSON.stringify({ role }) });
  const setStatusOf = (u: Row, next: "active" | "suspended") => {
    if (next === "suspended" && !confirm(`Suspend ${u.name}? They will be signed out and unable to log in until reactivated.`)) return;
    run(`${u.name} ${next === "suspended" ? "suspended" : "reactivated"}`, `/admin/users/${u.id}`, { method: "PATCH", body: JSON.stringify({ status: next }) });
  };
  const grant = async (u: Row, days: number) => {
    if (await run(`Premium granted to ${u.name} for ${days} days`, `/admin/users/${u.id}/premium`, { method: "POST", body: JSON.stringify({ days }) })) setGranting(null);
  };
  const revoke = (u: Row) => confirm(`End ${u.name}'s Premium now?`) && run(`Premium ended for ${u.name}`, `/admin/users/${u.id}/premium`, { method: "DELETE" });

  return (
    <>
      <PageHeader title="Accounts" />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" aria-hidden />
          <Input type="search" aria-label="Search accounts" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" maxLength={100} className="pl-9" />
        </div>
        <Segmented label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: "", label: "All" }, { value: "active", label: "Active" }, { value: "suspended", label: "Suspended" }]} />
      </div>

      {users.error && <div className="mb-4"><ErrorNote message={users.error} onRetry={users.reload} /></div>}
      <Card className="overflow-hidden">
        {!users.data ? <div className="p-5"><Skeleton className="h-60" /></div> : users.data.data.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted">No accounts match.</p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="border-b border-line bg-soft/60 text-xs text-muted">
                <tr><th className={th}>Name</th><th className={th}>Joined</th><th className={th}>Role</th><th className={th}>Plan</th><th className={th}>Status</th><th className={th}><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.data.data.map((u) => {
                  const self = u.id === me?.id;
                  return (
                    <tr key={u.id}>
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-side/8 text-sm font-semibold text-side uppercase" aria-hidden>{u.name[0]}</span>
                          <div className="min-w-0">
                            <span className="font-medium">{u.name}</span>{self && <span className="ml-2 text-xs text-faint">(you)</span>}
                            <span className="block max-w-60 truncate text-xs text-muted">{u.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="num px-5 py-2.5 text-muted">{date(u.createdAt)}</td>
                      <td className="px-5 py-2.5">
                        <Select aria-label={`Role for ${u.name}`} value={u.role} disabled={self} onChange={(e) => setRole(u, e.target.value)} className="h-9 w-32">
                          <option value="user">Student</option><option value="admin">Admin</option>
                        </Select>
                      </td>
                      <td className="px-5 py-2.5">
                        {u.plan === "pro" ? (
                          <span><Badge tone="accent">Premium</Badge>{u.planExpiresAt && <span className="num ml-2 text-xs text-muted">until {date(u.planExpiresAt)}</span>}</span>
                        ) : <Badge>Free</Badge>}
                      </td>
                      <td className="px-5 py-2.5">{u.status === "suspended" ? <Badge tone="bad">Suspended</Badge> : <Badge tone="good">Active</Badge>}</td>
                      <td className="px-5 py-2">
                        <div className="flex justify-end gap-1">
                          {u.plan === "pro" ? <Button size="sm" variant="ghost" onClick={() => revoke(u)}>End Premium</Button> : <Button size="sm" variant="ghost" onClick={() => setGranting(u)}>Grant Premium</Button>}
                          {!self && (u.status === "suspended"
                            ? <Button size="sm" variant="secondary" onClick={() => setStatusOf(u, "active")}>Reactivate</Button>
                            : <Button size="sm" variant="ghost" className="hover:text-bad" onClick={() => setStatusOf(u, "suspended")}>Suspend</Button>)}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {users.data && <Pagination {...users.data.pagination} onPage={setPage} />}
      </Card>
      {granting && <GrantDialog user={granting} onClose={() => setGranting(null)} onGrant={(days) => grant(granting, days)} />}
    </>
  );
}

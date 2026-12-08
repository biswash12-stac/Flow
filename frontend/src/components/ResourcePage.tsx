"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- rows and form bodies are shaped by each module's config, not one static type */
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useArrival } from "@/lib/useArrival";
import { toast } from "sonner";
import { api, ApiError, type Page } from "@/lib/api";
import { title as titleCase, todayISO } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { Button, Card, Dialog, Empty, ErrorNote, Field, Input, PageHeader, Pagination, Select, Skeleton, Textarea } from "./ui";

type Options = readonly (string | { value: string; label: string })[];
export type FieldDef = {
  name: string; // dot path for nested values, e.g. "metrics.distanceKm"
  label: string;
  type: "text" | "textarea" | "number" | "date" | "select" | "url";
  /** Plain strings are shown title-cased; use { value, label } for ids such as subjects. */
  options?: Options | ((form: Record<string, string>) => Options);
  placeholder?: string;
  hint?: string;
  required?: boolean;
  step?: string;
  half?: boolean;
  /** Show (and send) this field only when it applies, e.g. distance only for running. */
  showIf?: (form: Record<string, string>) => boolean;
};
export type Row = { _id: string } & Record<string, any>;
export type Column = { label: string; render: (row: Row) => React.ReactNode; className?: string };

export type ResourceConfig = {
  /** Replaces the default empty-state call to action, e.g. "create a subject first". */
  blocked?: string;
  title: string;
  sub?: string;
  path: string;
  singular: string;
  fields: FieldDef[];
  filters?: FieldDef[];
  columns: Column[];
  /** Extra per-row buttons, e.g. "Mark done" or "+1 progress". */
  actions?: (row: Row, update: (body: object) => Promise<void>, refresh: () => void) => React.ReactNode;
  /** Called after any add, edit or delete, for data kept outside the table. */
  onSaved?: () => void;
  /** Shown above the table; gets the active filter query string so it can match. */
  summary?: (query: string, version: number, refresh: () => void) => React.ReactNode;
};

const get = (obj: any, path: string) => path.split(".").reduce((o, k) => o?.[k], obj);
const optValue = (o: string | { value: string }) => (typeof o === "string" ? o : o.value);

const toForm = (fields: FieldDef[], row?: Row) =>
  Object.fromEntries(
    fields.map((f) => {
      const first = typeof f.options === "function" ? undefined : f.options?.[0];
      let v = row ? get(row, f.name) : f.type === "date" ? todayISO() : f.type === "select" && first ? optValue(first) : "";
      if (v && typeof v === "object" && "_id" in v) v = v._id; // populated reference
      if (v == null && f.type === "select" && first) v = optValue(first); // e.g. old transactions saved before "type" existed
      return [f.name, v == null ? "" : f.type === "date" ? String(v).slice(0, 10) : String(v)];
    }),
  );

// Empty numbers are left out (optional metrics); text is sent as-is so it can be cleared.
const toBody = (fields: FieldDef[], form: Record<string, string>) => {
  const body: Record<string, any> = {};
  for (const f of fields) {
    const [head, tail] = f.name.split(".");
    // Nested groups (e.g. metrics) are always sent whole, so details hidden after a type change are cleared.
    if (tail) body[head!] ??= {};
    if (f.showIf && !f.showIf(form)) continue;
    const raw = form[f.name] ?? "";
    if (f.type === "number" && raw === "") continue;
    const value = f.type === "number" ? Number(raw) : raw;
    if (tail) body[head!][tail] = value;
    else body[head!] = value;
  }
  return body;
};

function Control({ f, id, value, onChange, invalid, allLabel, form = {} }: { f: FieldDef; id: string; value: string; onChange: (v: string) => void; invalid?: boolean; allLabel?: string; form?: Record<string, string> }) {
  const options = typeof f.options === "function" ? f.options(form) : (f.options ?? []);
  if (f.type === "select")
    return (
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid}>
        {allLabel !== undefined && <option value="">{allLabel}</option>}
        {allLabel === undefined && !options.length && <option value="">Nothing to choose yet</option>}
        {allLabel === undefined && options.length > 0 && !options.some((o) => optValue(o) === value) && <option value="">Choose…</option>}
        {options.map((o) =>
          typeof o === "string" ? <option key={o} value={o}>{titleCase(o)}</option> : <option key={o.value} value={o.value}>{o.label}</option>,
        )}
      </Select>
    );
  if (f.type === "textarea")
    return <Textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={f.placeholder} maxLength={2000} aria-invalid={invalid} />;
  return (
    <Input
      id={id}
      type={f.type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={f.required}
      step={f.step}
      placeholder={f.placeholder}
      min={f.type === "number" ? 0 : undefined}
      inputMode={f.type === "number" ? "decimal" : undefined}
      aria-invalid={invalid}
    />
  );
}

export function ResourcePage({ config }: { config: ResourceConfig }) {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);

  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  const { data, error, loading, reload } = useApi<Page<Row>>(`${config.path}?page=${page}&limit=10${query ? `&${query}` : ""}`);
  const refresh = () => {
    reload();
    setVersion((v) => v + 1);
    config.onSaved?.();
  };

  const open = (row?: Row) => {
    setForm(toForm(config.fields, row));
    setErrors({});
    setEditing(row ?? "new");
  };

  // Dashboard quick actions link here with ?new to open the add form straight away.
  useArrival("new", () => !config.blocked && open());

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    const isNew = editing === "new";
    try {
      await api(isNew ? config.path : `${config.path}/${(editing as Row)._id}`, {
        method: isNew ? "POST" : "PUT",
        body: JSON.stringify(toBody(config.fields, form)),
      });
      toast.success(`${config.singular} ${isNew ? "added" : "updated"}`);
      setEditing(null);
      refresh();
    } catch (err) {
      const byField: Record<string, string> = {};
      for (const d of (err as ApiError).details ?? []) {
        const [field, ...msg] = d.split(": ");
        if (field && msg.length) byField[field] = msg.join(": ");
      }
      setErrors(byField);
      if (!Object.keys(byField).length) toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(row: Row) {
    if (!confirm(`Delete this ${config.singular.toLowerCase()}? This can't be undone.`)) return;
    try {
      await api(`${config.path}/${row._id}`, { method: "DELETE" });
      toast.success(`${config.singular} deleted`);
      refresh();
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  const update = (row: Row) => async (body: object) => {
    try {
      await api(`${config.path}/${row._id}`, { method: "PUT", body: JSON.stringify(body) });
      refresh();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const rows = data?.data ?? [];
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <>
      <PageHeader
        title={config.title}
        {...(config.sub ? { sub: config.sub } : {})}
        action={
          <Button onClick={() => open()} disabled={!!config.blocked} title={config.blocked}>
            <Plus className="size-4" aria-hidden />Add {config.singular.toLowerCase()}
          </Button>
        }
      />

      {config.summary?.(query, version, refresh)}

      {config.filters && (
        <div className="mb-4 flex flex-wrap items-end gap-3">
          {config.filters.map((f) => (
            <div key={f.name} className="w-full sm:w-44">
              <Field label={f.label}>
                {(id) => (
                  <Control f={f} id={id} value={filters[f.name] ?? ""} allLabel="All" onChange={(v) => { setFilters({ ...filters, [f.name]: v }); setPage(1); }} />
                )}
              </Field>
            </div>
          ))}
          {hasFilters && <Button variant="ghost" onClick={() => { setFilters({}); setPage(1); }}>Clear filters</Button>}
        </div>
      )}

      {error && <div className="mb-4"><ErrorNote message={error} onRetry={reload} /></div>}

      <Card className="overflow-hidden">
        {loading && !data ? (
          <div className="space-y-3 p-5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : rows.length === 0 ? (
          <Empty
            title={hasFilters ? "Nothing matches these filters" : `No ${config.title.toLowerCase()} yet`}
            {...(hasFilters ? {} : config.blocked ? { hint: config.blocked } : {})}
            action={!hasFilters && !config.blocked && <Button variant="secondary" onClick={() => open()}>Add {config.singular.toLowerCase()}</Button>}
          />
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="border-b border-line bg-soft/60 text-xs text-muted">
                <tr>
                  {config.columns.map((c) => <th key={c.label} scope="col" className={`px-5 py-3 font-medium ${c.className ?? ""}`}>{c.label}</th>)}
                  <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => (
                  <tr key={row._id} className="transition-colors hover:bg-soft/50">
                    {config.columns.map((c) => <td key={c.label} className={`px-5 py-3.5 ${c.className ?? ""}`}>{c.render(row)}</td>)}
                    <td className="px-5 py-2">
                      <div className="flex items-center justify-end gap-1">
                        {config.actions?.(row, update(row), refresh)}
                        <Button size="sm" variant="ghost" onClick={() => open(row)} aria-label={`Edit ${config.singular.toLowerCase()}`}><Pencil className="size-4" aria-hidden /></Button>
                        <Button size="sm" variant="ghost" onClick={() => remove(row)} aria-label={`Delete ${config.singular.toLowerCase()}`} className="hover:text-bad"><Trash2 className="size-4" aria-hidden /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination {...data.pagination} onPage={setPage} />}
      </Card>

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={`${editing === "new" ? "Add" : "Edit"} ${config.singular.toLowerCase()}`}>
        <form onSubmit={save} className="grid grid-cols-2 gap-4">
          {config.fields.filter((f) => !f.showIf || f.showIf(form)).map((f) => (
            <div key={f.name} className={f.half ? "col-span-2 sm:col-span-1" : "col-span-2"}>
              <Field label={f.label + (f.required ? "" : " (optional)")} error={errors[f.name]} hint={f.hint}>
                {(id) => <Control f={f} id={id} form={form} value={form[f.name] ?? ""} invalid={!!errors[f.name]} onChange={(v) => setForm({ ...form, [f.name]: v })} />}
              </Field>
            </div>
          ))}
          <div className="col-span-2 mt-2 flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

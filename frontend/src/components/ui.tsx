"use client";
import { Loader2, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; loading?: boolean; size?: "sm" | "md" };
export function Button({ variant = "primary", size = "md", loading, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        "press inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60",
        size === "sm" ? "h-9 px-3 text-sm" : "h-11 px-4 text-sm",
        variant === "primary" && "bg-gold text-side hover:bg-gold-hover",
        variant === "secondary" && "border border-line bg-surface text-ink hover:border-faint/40 hover:bg-soft",
        variant === "ghost" && "text-muted hover:bg-soft hover:text-ink",
        variant === "danger" && "bg-bad text-white hover:bg-red-700",
        className,
      )}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

const control =
  "h-11 w-full rounded-lg border border-line bg-surface px-3 text-[15px] text-ink transition-colors placeholder:text-faint hover:border-faint/40 focus:border-mocha focus:ring-3 focus:ring-mocha/15 focus:outline-none aria-invalid:border-bad";

export function Field({ label, error, hint, children }: { label: string; error?: string | undefined; hint?: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-ink">{label}</label>
      {children(id)}
      {error ? <p className="text-sm text-bad" role="alert">{error}</p> : hint && <p className="text-sm text-faint">{hint}</p>}
    </div>
  );
}
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(control, p.className)} />;
export const Textarea = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...p} className={cx(control, "h-auto min-h-24 py-2.5", p.className)} />;
export const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(control, "cursor-pointer pr-8", p.className)} />;

export const Card = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <section className={cx("rounded-xl border border-line bg-surface shadow-card", className)}>{children}</section>
);

export function CardHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      {action}
    </div>
  );
}

/** A headline number. With `href` the whole card is a link to the page behind it. */
export function Stat({ label, value, sub, tone, icon: Icon, href }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "bad" | "good"; icon?: LucideIcon; href?: string }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        {Icon && (
          <span className={cx("grid size-9 shrink-0 place-items-center rounded-lg", tone === "bad" ? "bg-bad-soft text-bad" : tone === "good" ? "bg-good-soft text-good" : "bg-accent-soft text-accent")} aria-hidden>
            <Icon className="size-[18px]" />
          </span>
        )}
      </div>
      <p className={cx("num mt-1 text-[1.75rem] leading-tight font-semibold tracking-tight", tone === "bad" && "text-bad", tone === "good" && "text-good")}>{value}</p>
      {sub && <p className="mt-1 text-sm text-faint">{sub}</p>}
    </>
  );
  const box = "block rounded-xl border border-line bg-surface p-5 shadow-card";
  return href ? (
    <Link href={href} className={cx(box, "transition-[border-color,box-shadow] hover:border-accent/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus")}>{body}</Link>
  ) : (
    <section className={box}>{body}</section>
  );
}

const badgeTones = {
  neutral: "bg-soft text-muted",
  good: "bg-good-soft text-good",
  bad: "bg-bad-soft text-bad",
  warn: "bg-warn-soft text-warn",
  accent: "bg-accent-soft text-accent",
};
export const Badge = ({ tone = "neutral", children }: { tone?: keyof typeof badgeTones; children: React.ReactNode }) => (
  <span className={cx("inline-flex h-6 items-center rounded-md px-2 text-xs font-medium whitespace-nowrap", badgeTones[tone])}>{children}</span>
);

export function Progress({ value, tone = "accent", label }: { value: number; tone?: "accent" | "good" | "warn"; label: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 w-full overflow-hidden rounded-full bg-soft">
      <div
        className={cx("grow-x h-full rounded-full", tone === "accent" && "bg-accent-fill", tone === "good" && "bg-good", tone === "warn" && "bg-warn")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export const Empty = ({ title, hint, action, icon: Icon }: { title: string; hint?: string; action?: React.ReactNode; icon?: React.ComponentType<{ className?: string }> }) => (
  <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
    {Icon && <span className="mb-1 grid size-11 place-items-center rounded-full bg-soft text-muted" aria-hidden><Icon className="size-5" /></span>}
    <p className="font-medium text-ink">{title}</p>
    {hint && <p className="max-w-sm text-sm text-muted">{hint}</p>}
    {action && <div className="mt-2">{action}</div>}
  </div>
);

export const Skeleton = ({ className }: { className?: string }) => <div className={cx("animate-pulse rounded-lg bg-soft", className)} />;

export const ErrorNote = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-bad-soft px-4 py-3 text-sm text-bad">
    <span>{message}</span>
    {onRetry && <Button size="sm" variant="secondary" onClick={onRetry}>Retry</Button>}
  </div>
);

export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight text-balance">{title}</h1>
        {sub && <p className="mt-1.5 max-w-2xl text-muted">{sub}</p>}
      </div>
      {action}
    </header>
  );
}

/** Native <dialog>: focus trap, Esc and top layer for free. */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="dialog-title"
      className="modal m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 id="dialog-title" className="font-semibold">{title}</h2>
        <button onClick={onClose} aria-label="Close" className="press grid size-9 cursor-pointer place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="p-5">{open && children}</div>
    </dialog>
  );
}

export function Pagination({ page, limit, total, onPage }: { page: number; limit: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between border-t border-line px-5 py-3 text-sm text-muted">
      <span className="num">Page {page} of {pages}</span>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </nav>
  );
}

/** Horizontal bars with the value written out, so nothing relies on color or length alone. */
export function BarList({ items, format = String }: { items: { label: string; value: number }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((i, n) => (
        <li key={i.label}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="text-ink">{i.label}</span>
            <span className="num text-muted">{format(i.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-soft">
            <div className="grow-x h-full rounded-full bg-accent-fill" style={{ width: `${(i.value / max) * 100}%`, animationDelay: `${n * 40}ms` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Columns({ items, format = String }: { items: { label: string; value: number }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="flex h-48 items-end gap-2" role="list">
      {items.map((i, n) => (
        <div key={i.label} role="listitem" className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" aria-label={`${i.label}: ${format(i.value)}`}>
          <span className="num truncate text-xs text-muted">{format(i.value)}</span>
          <div className="grow-y w-full max-w-12 rounded-t-md bg-accent-fill" style={{ height: `${Math.max(2, (i.value / max) * 100)}%`, animationDelay: `${n * 30}ms` }} />
          <span className="num w-full truncate text-center text-xs text-faint">{i.label}</span>
        </div>
      ))}
    </div>
  );
}

const titleCase = (s: string) => (s === "done" ? "Completed" : s.charAt(0).toUpperCase() + s.slice(1).replace("-", " "));
export const StatusBadge = ({ status, overdue }: { status: string; overdue?: boolean }) =>
  overdue ? <Badge tone="bad">Overdue</Badge> : <Badge tone={status === "done" ? "good" : status === "in-progress" ? "accent" : "neutral"}>{titleCase(status)}</Badge>;

/** A small set of mutually exclusive views, e.g. All / Assignments / Lab reports. */
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg border border-line bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "press inline-flex h-8 cursor-pointer items-center rounded-md px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus",
            value === o.value ? "bg-mocha text-white" : "text-muted hover:bg-soft hover:text-ink",
          )}
        >
          {o.label}
          {o.count !== undefined && <span className="num ml-1.5 text-xs opacity-75">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

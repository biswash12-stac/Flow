"use client";
import {
  ArrowLeft, BarChart3, CheckSquare, CreditCard, Dumbbell, History, LayoutDashboard, LogOut, Menu, Settings2, Shield, Sparkles, Target, Users, Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { Skeleton } from "./ui";

type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean };

const APP_NAV: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: LayoutDashboard },
  { href: "/expenses", label: "Money", icon: Wallet },
  { href: "/fitness", label: "Fitness", icon: Dumbbell },
  { href: "/assignments", label: "Assignments", icon: CheckSquare },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/payments", label: "Payments", icon: CreditCard },
  { href: "/admin/plans", label: "Plans", icon: Settings2 },
  { href: "/admin/activity", label: "Activity log", icon: History },
];

/** The user app and the admin console share this frame but not its colors, nav or brand. */
export function Shell({ children, variant = "app" }: { children: React.ReactNode; variant?: "app" | "admin" }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const admin = variant === "admin";
  const allowed = !!user && (!admin || user.role === "admin");

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else if (admin && user.role !== "admin") router.replace("/dashboard");
  }, [loading, user, admin, router]);

  if (loading || !allowed) {
    return (
      <div data-theme={admin ? "admin" : undefined} className="min-h-dvh bg-bg">
        <div className="mx-auto max-w-6xl space-y-4 p-8" aria-busy="true">
          <Skeleton className="h-8 w-48" />
          <div className="grid gap-4 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>
        </div>
      </div>
    );
  }

  const nav = admin ? ADMIN_NAV : APP_NAV;
  const brand = (
    <Link href={admin ? "/admin" : "/dashboard"} className="flex items-center gap-2.5 px-2 py-1">
      <span className="grid size-8 place-items-center rounded-lg bg-gold text-sm font-semibold text-side" aria-hidden>
        {admin ? <Shield className="size-4" /> : "F"}
      </span>
      <span className="leading-tight">
        <span className="block font-semibold tracking-tight">Flow</span>
        {admin && <span className="block text-xs text-side-muted">Admin console</span>}
      </span>
    </Link>
  );

  const sidebar = (
    <div className="flex h-full flex-col text-side-ink">
      {brand}
      <nav className="mt-8 flex-1 space-y-1" aria-label={admin ? "Admin" : "Main"}>
        {nav.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                active ? "bg-white/12 text-side-ink" : "text-side-muted hover:bg-white/6 hover:text-side-ink"
              }`}
            >
              {active && <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-gold" aria-hidden />}
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>

      {admin ? (
        <Link href="/dashboard" className="mb-3 flex h-10 items-center gap-2 rounded-lg px-3 text-sm text-side-muted transition-colors hover:bg-white/6 hover:text-side-ink">
          <ArrowLeft className="size-4" aria-hidden />Back to my Flow
        </Link>
      ) : (
        <>
          {user.role === "admin" && (
            <Link href="/admin" className="mb-2 flex h-10 items-center gap-2 rounded-lg px-3 text-sm text-side-muted transition-colors hover:bg-white/6 hover:text-side-ink">
              <Shield className="size-4" aria-hidden />Admin console
            </Link>
          )}
          {user.plan === "free" && (
            <Link href="/upgrade" className="mb-3 flex items-center gap-2.5 rounded-lg bg-white/8 px-3 py-2.5 text-sm transition-colors hover:bg-white/12">
              <Sparkles className="size-4 shrink-0 text-gold" aria-hidden />
              <span className="font-medium">Upgrade to Premium</span>
            </Link>
          )}
        </>
      )}

      <div className="flex items-center gap-3 border-t border-white/10 px-1 pt-4">
        <div className="grid size-9 shrink-0 place-items-center rounded-full bg-white/12 text-sm font-semibold uppercase" aria-hidden>{user.name[0]}</div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-sm font-medium">
            <span className="truncate">{user.name}</span>
            {(admin || user.plan === "pro") && (
              <span className="rounded bg-gold px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-side uppercase">{admin ? "Admin" : "Premium"}</span>
            )}
          </p>
          <p className="truncate text-xs text-side-muted">{user.email}</p>
        </div>
        <button onClick={logout} aria-label="Log out" className="press grid size-9 cursor-pointer place-items-center rounded-lg text-side-muted hover:bg-white/10 hover:text-side-ink">
          <LogOut className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );

  return (
    <div data-theme={admin ? "admin" : undefined} className="min-h-dvh bg-bg text-ink lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="sticky top-0 hidden h-dvh bg-side p-4 lg:block">{sidebar}</aside>
      <div className="sticky top-0 z-20 flex h-14 items-center justify-between bg-side px-4 text-side-ink lg:hidden">
        <span className="font-semibold">Flow{admin && <span className="ml-2 text-xs font-normal text-side-muted">Admin console</span>}</span>
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-white/10">
          <Menu className="size-5" aria-hidden />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} aria-hidden />
          <aside className="enter absolute inset-y-0 left-0 w-72 bg-side p-4">{sidebar}</aside>
        </div>
      )}
      <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">
        <div key={pathname} className="enter mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}

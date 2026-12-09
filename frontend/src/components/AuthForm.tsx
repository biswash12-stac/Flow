"use client";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button, Field, Input } from "./ui";

type Mode = "login" | "register";

export function AuthForm({ mode }: { mode: Mode }) {
  const { user, login, register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

 useEffect(() => {
  if (!user) return;
  if (user.role === "admin") {
    router.replace("/admin/plans");
  } else {
    router.replace("/dashboard");
  }
}, [user, router]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setFormError("");
    try {
      if (mode === "login") await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
    } catch (err) {
      const e = err as ApiError;
      // Backend details look like "password: Password needs a number"; show each next to its field.
      const byField: Record<string, string> = {};
      for (const d of e.details ?? []) {
        const [field, ...msg] = d.split(": ");
        if (field && msg.length && !byField[field]) byField[field] = msg.join(": ");
      }
      setErrors(byField);
      if (!Object.keys(byField).length) setFormError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const isLogin = mode === "login";
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="enter w-full max-w-sm">
        <div className="mb-8 flex items-center gap-2 text-lg font-semibold tracking-tight">
          <span className="grid size-8 place-items-center rounded-lg bg-side text-gold" aria-hidden>F</span>
          Flow
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{isLogin ? "Welcome back" : "Create your account"}</h1>
        <p className="mt-1 text-muted">{isLogin ? "Log in to see your day." : "Expenses, workouts, assignments and goals in one place."}</p>

        <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
          {!isLogin && (
            <Field label="Name" error={errors.name}>
              {(id) => <Input id={id} autoComplete="name" required minLength={3} value={form.name} onChange={set("name")} aria-invalid={!!errors.name} />}
            </Field>
          )}
          <Field label="Email" error={errors.email}>
            {(id) => <Input id={id} type="email" autoComplete="email" required value={form.email} onChange={set("email")} aria-invalid={!!errors.email} />}
          </Field>
          <Field label="Password" error={errors.password} hint={isLogin ? undefined : "8+ characters with upper and lower case letters and a number"}>
            {(id) => (
              <div className="relative">
                <Input id={id} type={showPassword ? "text" : "password"} autoComplete={isLogin ? "current-password" : "new-password"} required value={form.password} onChange={set("password")} aria-invalid={!!errors.password} className="pr-11" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  title={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center rounded-r-lg text-muted hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                >
                  {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                </button>
              </div>
            )}
          </Field>
          {formError && <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2.5 text-sm text-bad">{formError}</p>}
          <Button type="submit" loading={busy} className="w-full">{isLogin ? "Log in" : "Create account"}</Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          {isLogin ? "New to Flow? " : "Already have an account? "}
          <Link href={isLogin ? "/register" : "/login"} className="font-medium text-accent underline-offset-4 hover:underline">
            {isLogin ? "Create an account" : "Log in"}
          </Link>
        </p>
      </div>
    </main>
  );
}

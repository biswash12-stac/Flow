"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, tokenStore } from "./api";

export type User = { id: string; name: string; email: string; role: "user" | "admin"; status: "active" | "suspended"; plan: "free" | "pro"; planExpiresAt: string | null; heightCm?: number | null };
type AuthState = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const { data } = await api<{ data: User }>("/auth/me");
    setUser(data);
  }, []);

  useEffect(() => {
    const me = tokenStore.get() ? api<{ data: User }>("/auth/me").then((r) => r.data) : Promise.resolve(null);
    me.then(setUser, () => setUser(null)).finally(() => setLoading(false));
  }, []);

  const signIn = async (path: string, body: object) => {
    const { data } = await api<{ data: { user: User; token: string } }>(path, { method: "POST", body: JSON.stringify(body) });
    tokenStore.set(data.token);
    setUser(data.user);
  };

  const value: AuthState = {
    user,
    loading,
    refresh,
    login: (email, password) => signIn("/auth/login", { email, password }),
    register: (name, email, password) => signIn("/auth/register", { name, email, password }),
    logout: () => {
      tokenStore.clear();
      setUser(null);
      window.location.href = "/login";
    },
  };
  return <AuthContext value={value}>{children}</AuthContext>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};

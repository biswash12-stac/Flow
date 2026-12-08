const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";
const TOKEN_KEY = "flow-token";

export class ApiError extends Error {
  constructor(message: string, public status: number, public details: string[] = []) {
    super(message);
  }
}

export const tokenStore = {
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY)),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** fetch wrapper: JSON in/out, Bearer token, backend's { error: { message } } shape turned into ApiError. */
export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStore.get();
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      ...init,
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError("Can't reach the server. Is the backend running?", 0);
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Expired token, or the account was suspended mid-session: sign out; logging in again explains why.
    if (token && (res.status === 401 || (res.status === 403 && /suspended/i.test(body?.error?.message ?? "")))) {
      tokenStore.clear();
      window.location.href = "/login";
    }
    throw new ApiError(body?.error?.message ?? `Request failed (${res.status})`, res.status, body?.error?.details);
  }
  return body as T;
}

export type Page<T> = { data: T[]; pagination: { page: number; limit: number; total: number } };

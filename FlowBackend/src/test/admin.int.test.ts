import assert from "node:assert/strict";
import { test } from "node:test";
import { api, newUser } from "./harness.js";

test("suspend blocks login and existing tokens immediately; activate restores", async () => {
  const admin = await newUser("admin");
  const s = await newUser();
  assert.equal((await api("GET", "/auth/me", { token: s.token })).status, 200);

  assert.equal((await api("PATCH", `/admin/users/${s.id}`, { token: admin.token, body: { status: "suspended" } })).status, 200);
  assert.equal((await api("GET", "/auth/me", { token: s.token })).status, 403);
  assert.equal((await api("GET", "/expenses", { token: s.token })).status, 403);
  const login = await api("POST", "/auth/login", { body: { email: s.email, password: "Str0ngPass!x" } });
  assert.equal(login.status, 403);

  await api("PATCH", `/admin/users/${s.id}`, { token: admin.token, body: { status: "active" } });
  assert.equal((await api("GET", "/auth/me", { token: s.token })).status, 200);

  const logs = (await api("GET", "/admin/audit-logs", { token: admin.token })).body.data.map((l: any) => l.action);
  assert.ok(logs.includes("user.suspend") && logs.includes("user.activate"));
});

test("admins cannot suspend or demote themselves; students cannot use admin endpoints", async () => {
  const admin = await newUser("admin");
  const s = await newUser();
  assert.equal((await api("PATCH", `/admin/users/${admin.id}`, { token: admin.token, body: { status: "suspended" } })).status, 400);
  assert.equal((await api("PATCH", `/admin/users/${admin.id}`, { token: admin.token, body: { role: "user" } })).status, 400);
  for (const [m, path] of [["GET", "/admin/users"], ["PATCH", `/admin/users/${s.id}`], ["POST", `/admin/users/${s.id}/premium`], ["PUT", "/admin/settings/plans"], ["GET", "/admin/audit-logs"]] as const) {
    assert.equal((await api(m, path, { token: s.token, ...(m === "GET" ? {} : { body: {} }) })).status, 403, `${m} ${path}`);
  }
  // The old way of setting a plan directly is gone.
  await api("PATCH", `/admin/users/${s.id}`, { token: admin.token, body: { plan: "pro" } });
  assert.equal((await api("GET", "/auth/me", { token: s.token })).body.data.plan, "free");
});

test("admin grants and revokes Premium with history and audit", async () => {
  const admin = await newUser("admin");
  const s = await newUser();
  const granted = await api("POST", `/admin/users/${s.id}/premium`, { token: admin.token, body: { days: 30 } });
  assert.equal(granted.status, 200);
  assert.equal(granted.body.data.plan, "pro");
  assert.equal((await api("GET", "/expenses/reports/weekly", { token: s.token })).status, 200);

  const subs = await api("GET", `/admin/subscriptions?user=${s.id}`, { token: admin.token });
  assert.equal(subs.body.data.length, 1);
  assert.equal(subs.body.data[0].source, "admin");

  const revoked = await api("DELETE", `/admin/users/${s.id}/premium`, { token: admin.token });
  assert.equal(revoked.body.data.plan, "free");
  assert.equal((await api("GET", "/expenses/reports/weekly", { token: s.token })).status, 403);
  const actions = (await api("GET", "/admin/audit-logs", { token: admin.token })).body.data.map((l: any) => l.action);
  assert.ok(actions.includes("premium.grant") && actions.includes("premium.revoke"));
});

test("plan settings are configurable and apply to limits and checkout price", async () => {
  const admin = await newUser("admin");
  const s = await newUser();
  assert.deepEqual((await api("GET", "/payments/plan", { token: s.token })).body.data, { price: 100, durationDays: 30, freeMaxSubjects: 5 });
  const saved = await api("PUT", "/admin/settings/plans", { token: admin.token, body: { proPrice: 150, proDurationDays: 60, freeMaxSubjects: 2 } });
  assert.equal(saved.status, 200);
  assert.deepEqual((await api("GET", "/payments/plan", { token: s.token })).body.data, { price: 150, durationDays: 60, freeMaxSubjects: 2 });
  await api("POST", "/subjects", { token: s.token, body: { name: "A", semester: "6" } });
  await api("POST", "/subjects", { token: s.token, body: { name: "B", semester: "6" } });
  assert.equal((await api("POST", "/subjects", { token: s.token, body: { name: "C", semester: "6" } })).status, 403);
  assert.equal((await api("PUT", "/admin/settings/plans", { token: admin.token, body: { proPrice: 0, proDurationDays: 30, freeMaxSubjects: 5 } })).status, 400);
  // Restore defaults for other tests in this file.
  await api("PUT", "/admin/settings/plans", { token: admin.token, body: { proPrice: 100, proDurationDays: 30, freeMaxSubjects: 5 } });
});

test("privacy: admin sees only counts, never another student's records", async () => {
  const admin = await newUser("admin");
  const s = await newUser();
  await api("POST", "/expenses", { token: s.token, body: { amount: 42, category: "food", date: "2026-12-01", note: "private note" } });
  const stats = await api("GET", "/admin/stats", { token: admin.token });
  assert.ok(stats.body.data.usage.transactions >= 1);
  assert.equal(JSON.stringify(stats.body).includes("private note"), false);
  // Admin's own resource lists are owner-scoped like anyone else's.
  assert.equal((await api("GET", "/expenses", { token: admin.token })).body.data.length, 0);
  const users = await api("GET", `/admin/users?q=${encodeURIComponent(s.email)}`, { token: admin.token });
  assert.equal(users.body.data.length, 1);
  assert.equal(JSON.stringify(users.body).includes("password"), false);
});

test("user search treats input as text, not a pattern", async () => {
  const admin = await newUser("admin");
  assert.equal((await api("GET", "/admin/users?q=.*", { token: admin.token })).body.data.length, 0);
});

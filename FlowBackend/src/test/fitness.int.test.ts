import assert from "node:assert/strict";
import { test } from "node:test";
import { api, newUser } from "./harness.js";

const today = () => new Date().toISOString().slice(0, 10);

test("workouts with notes; weekly progress against a goal", async () => {
  const u = await newUser();
  const w = await api("POST", "/workouts", { token: u.token, body: { type: "running", duration: 30, date: today(), notes: "Easy pace" } });
  assert.equal(w.status, 201);
  assert.equal(w.body.data.notes, "Easy pace");
  await api("POST", "/workouts", { token: u.token, body: { type: "gym", duration: 45, date: today() } });

  // No goal yet: progress is null, not 0%.
  let weekly = await api("GET", "/workouts/weekly?weeks=4", { token: u.token });
  assert.equal(weekly.body.data.weeks.length, 4);
  assert.equal(weekly.body.data.weeks[3].minutes, 75);
  assert.equal(weekly.body.data.weeks[3].minutesPercent, null);

  assert.equal((await api("PUT", "/workouts/goal", { token: u.token, body: { weeklyMinutes: 150, weeklySessions: 4 } })).status, 200);
  weekly = await api("GET", "/workouts/weekly?weeks=4", { token: u.token });
  assert.deepEqual(weekly.body.data.goal, { weeklyMinutes: 150, weeklySessions: 4 });
  const thisWeek = weekly.body.data.weeks[3];
  assert.equal(thisWeek.sessions, 2);
  assert.equal(thisWeek.minutesPercent, 50);
  assert.equal(thisWeek.sessionsPercent, 50);
  assert.equal(weekly.body.data.weeks[0].minutes, 0);

  // Clearing one target keeps the other.
  await api("PUT", "/workouts/goal", { token: u.token, body: { weeklySessions: null } });
  assert.deepEqual((await api("GET", "/workouts/goal", { token: u.token })).body.data, { weeklyMinutes: 150, weeklySessions: null });
  assert.equal((await api("PUT", "/workouts/goal", { token: u.token, body: { weeklyMinutes: -5 } })).status, 400);
});

test("fitness data and goals are private", async () => {
  const a = await newUser();
  const b = await newUser();
  await api("POST", "/workouts", { token: a.token, body: { type: "yoga", duration: 20, date: today() } });
  await api("PUT", "/workouts/goal", { token: a.token, body: { weeklyMinutes: 100 } });
  const wb = await api("GET", "/workouts/weekly?weeks=1", { token: b.token });
  assert.equal(wb.body.data.weeks[0].minutes, 0);
  assert.equal(wb.body.data.goal.weeklyMinutes, null);
});

test("optional weight log", async () => {
  const u = await newUser();
  assert.equal((await api("POST", "/weights", { token: u.token, body: { weightKg: 62.5, date: today() } })).status, 201);
  assert.equal((await api("POST", "/weights", { token: u.token, body: { weightKg: 0, date: today() } })).status, 400);
  assert.equal((await api("GET", "/weights", { token: u.token })).body.data[0].weightKg, 62.5);
});

test("calorie estimates are Premium-only on the server and use the logged weight", async () => {
  const { grantPremium } = await import("../utils/entitlements.js");
  const u = await newUser();
  const day = new Date().toISOString().slice(0, 10);
  await api("POST", "/workouts", { token: u.token, body: { type: "running", duration: 30, date: day } });
  // Free: refused, and the normal list carries no calorie fields.
  assert.equal((await api("GET", "/workouts/calories", { token: u.token })).status, 403);
  assert.equal(JSON.stringify((await api("GET", "/workouts", { token: u.token })).body).includes("kcal"), false);

  await grantPremium(u.id, 30, "admin");
  let c = await api("GET", "/workouts/calories?days=7", { token: u.token });
  assert.equal(c.status, 200);
  assert.equal(c.body.data.needsWeight, true);
  assert.equal(c.body.data.workouts[0].kcal, null);
  assert.equal(c.body.data.total, 0);

  await api("POST", "/weights", { token: u.token, body: { weightKg: 70, date: "2026-01-01" } });
  c = await api("GET", "/workouts/calories?days=7", { token: u.token });
  assert.equal(c.body.data.needsWeight, false);
  assert.equal(c.body.data.workouts[0].kcal, 294);
  assert.equal(c.body.data.total, 294);
  assert.equal(c.body.data.daily.length, 7);
  assert.equal(c.body.data.daily.reduce((s: number, d: { kcal: number }) => s + d.kcal, 0), 294);
});

test("height for BMI: own profile only, validated, no role/plan changes", async () => {
  const u = await newUser();
  assert.equal((await api("GET", "/auth/me", { token: u.token })).body.data.heightCm, null);
  const set = await api("PATCH", "/auth/me", { token: u.token, body: { heightCm: 170 } });
  assert.equal(set.status, 200);
  assert.equal(set.body.data.heightCm, 170);
  assert.equal((await api("GET", "/auth/me", { token: u.token })).body.data.heightCm, 170);
  assert.equal((await api("PATCH", "/auth/me", { token: u.token, body: { heightCm: 300 } })).status, 400);
  // Unknown fields are refused, so a student cannot make themselves admin or Premium this way.
  assert.equal((await api("PATCH", "/auth/me", { token: u.token, body: { heightCm: 170, role: "admin" } })).status, 400);
  assert.equal((await api("PATCH", "/auth/me", { token: u.token, body: { plan: "pro" } })).status, 400);
  assert.equal((await api("GET", "/auth/me", { token: u.token })).body.data.role, "user");
  assert.equal((await api("PATCH", "/auth/me", { body: { heightCm: 170 } })).status, 401);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import jwt from "jsonwebtoken";
import { api, newUser } from "./harness.js";

test("register gives a student on the free plan, never exposing the password", async () => {
  const res = await api("POST", "/auth/register", { body: { name: "Ann Student", email: "ann@test.local", password: "Str0ngPass!x" } });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.user.role, "user");
  assert.equal(res.body.data.user.plan, "free");
  assert.equal(JSON.stringify(res.body).includes("password"), false);
});

test("client cannot self-assign admin at registration", async () => {
  const res = await api("POST", "/auth/register", { body: { name: "Eve Sneaky", email: "eve@test.local", password: "Str0ngPass!x", role: "admin" } });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.user.role, "user");
});

test("login: wrong password and unknown email give the same 401", async () => {
  const { email } = await newUser();
  const wrong = await api("POST", "/auth/login", { body: { email, password: "Wr0ngPass!x" } });
  const unknown = await api("POST", "/auth/login", { body: { email: "nobody@test.local", password: "Wr0ngPass!x" } });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.body.error.message, unknown.body.error.message);
});

test("protected routes reject missing, forged and alg:none tokens", async () => {
  const { id } = await newUser();
  assert.equal((await api("GET", "/auth/me")).status, 401);
  const forged = jwt.sign({ userId: id }, "not-the-server-secret-but-long-enough-to-sign");
  assert.equal((await api("GET", "/auth/me", { token: forged })).status, 401);
  const none = jwt.sign({ userId: id }, "", { algorithm: "none" });
  assert.equal((await api("GET", "/auth/me", { token: none })).status, 401);
});

test("students get 403 on admin routes; admins get 200", async () => {
  const student = await newUser();
  const admin = await newUser("admin");
  assert.equal((await api("GET", "/admin/stats", { token: student.token })).status, 403);
  assert.equal((await api("GET", "/admin/stats", { token: admin.token })).status, 200);
});

test("ownership: another user's record is invisible (404), not editable, not deletable", async () => {
  const a = await newUser();
  const b = await newUser();
  const created = await api("POST", "/expenses", { token: a.token, body: { amount: 250, category: "food", date: "2026-12-01" } });
  assert.equal(created.status, 201);
  const id = created.body.data._id;
  assert.equal((await api("GET", `/expenses/${id}`, { token: b.token })).status, 404);
  assert.equal((await api("PUT", `/expenses/${id}`, { token: b.token, body: { amount: 1 } })).status, 404);
  assert.equal((await api("DELETE", `/expenses/${id}`, { token: b.token })).status, 404);
  assert.equal((await api("GET", "/expenses", { token: b.token })).body.data.length, 0);
  assert.equal((await api("GET", `/expenses/${id}`, { token: a.token })).body.data.amount, 250);
});

test("invalid ids return 400 without echoing the input", async () => {
  const { token } = await newUser();
  const res = await api("GET", "/expenses/<script>x", { token });
  assert.equal(res.status, 400);
  assert.equal(JSON.stringify(res.body).includes("<script>"), false);
});

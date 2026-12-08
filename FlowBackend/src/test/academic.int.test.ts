import assert from "node:assert/strict";
import { test } from "node:test";
import { api, newUser } from "./harness.js";
import { grantPremium } from "../utils/entitlements.js";

const subject = (token: string, name: string, semester = "Semester 6") => api("POST", "/subjects", { token, body: { name, semester } });

test("free plan: 5 subjects, the 6th is refused with 403; premium is unlimited", async () => {
  const free = await newUser();
  for (let i = 1; i <= 5; i++) assert.equal((await subject(free.token, `Subject ${i}`)).status, 201);
  const sixth = await subject(free.token, "Subject 6");
  assert.equal(sixth.status, 403);
  assert.match(sixth.body.error.message, /Free plan allows 5 subjects/);
  const usage = await api("GET", "/subjects/usage", { token: free.token });
  assert.deepEqual(usage.body.data, { plan: "free", used: 5, limit: 5 });
  // Renaming an existing subject is still allowed at the limit.
  const first = (await api("GET", "/subjects", { token: free.token })).body.data[0];
  assert.equal((await api("PUT", `/subjects/${first._id}`, { token: free.token, body: { description: "Core paper" } })).status, 200);

  const pro = await newUser();
  await grantPremium(pro.id, 30, "admin");
  for (let i = 1; i <= 7; i++) assert.equal((await subject(pro.token, `Pro ${i}`)).status, 201);
  assert.equal((await api("GET", "/subjects/usage", { token: pro.token })).body.data.limit, null);
});

test("expired premium falls back to the free limit", async () => {
  const u = await newUser();
  await grantPremium(u.id, -1, "admin"); // already expired
  for (let i = 1; i <= 5; i++) await subject(u.token, `S${i}`);
  assert.equal((await subject(u.token, "S6")).status, 403);
  assert.equal((await api("GET", "/auth/me", { token: u.token })).body.data.plan, "free");
});

test("assignments: text topic without URL, description, editable deadline, filter by semester, sort", async () => {
  const u = await newUser();
  await grantPremium(u.id, 30, "admin"); // two semesters need Premium
  const s6 = (await subject(u.token, "Networks", "Semester 6")).body.data._id;
  const s5 = (await subject(u.token, "Maths", "Semester 5")).body.data._id;
  const a = await api("POST", "/assignments", { token: u.token, body: { title: "Read TCP chapter", subject: s6, description: "Topic: congestion control", dueDate: "2026-12-20" } });
  assert.equal(a.status, 201);
  assert.equal(a.body.data.link, "");
  assert.equal(a.body.data.description, "Topic: congestion control");
  await api("POST", "/assignments", { token: u.token, body: { title: "Integrals", subject: s5, dueDate: "2026-12-10" } });

  const moved = await api("PUT", `/assignments/${a.body.data._id}`, { token: u.token, body: { dueDate: "2026-12-24" } });
  assert.equal(moved.body.data.dueDate.slice(0, 10), "2026-12-24");

  const sem6 = await api("GET", "/assignments?semester=Semester%206", { token: u.token });
  assert.deepEqual(sem6.body.data.map((x: any) => x.title), ["Read TCP chapter"]);
  const latestFirst = await api("GET", "/assignments?sort=-dueDate", { token: u.token });
  assert.deepEqual(latestFirst.body.data.map((x: any) => x.title), ["Read TCP chapter", "Integrals"]);
  // Unknown sort fields are ignored, not passed to MongoDB.
  assert.equal((await api("GET", "/assignments?sort=$where", { token: u.token })).status, 200);
});

test("assignment links must be http(s)", async () => {
  const u = await newUser();
  const s = (await subject(u.token, "Web")).body.data._id;
  const bad = await api("POST", "/assignments", { token: u.token, body: { title: "x", subject: s, dueDate: "2026-12-20", link: "javascript:alert(1)" } });
  assert.equal(bad.status, 400);
});

test("cannot attach work to another user's subject", async () => {
  const a = await newUser();
  const b = await newUser();
  const sa = (await subject(a.token, "Private")).body.data._id;
  assert.equal((await api("POST", "/assignments", { token: b.token, body: { title: "x", subject: sa, dueDate: "2026-12-20" } })).status, 400);
  assert.equal((await api("POST", "/lab-reports", { token: b.token, body: { title: "x", subject: sa, dueDate: "2026-12-20" } })).status, 400);
});

test("lab reports: questions add/edit/complete/delete and progress", async () => {
  const u = await newUser();
  const s = (await subject(u.token, "Physics Lab")).body.data._id;
  const lab = await api("POST", "/lab-reports", { token: u.token, body: { title: "Lab 3: Optics", subject: s, dueDate: "2026-12-15" } });
  assert.equal(lab.status, 201);
  assert.deepEqual(lab.body.data.progress, { done: 0, total: 0, percent: 0 });
  const id = lab.body.data._id;

  let r = await api("POST", `/lab-reports/${id}/questions`, { token: u.token, body: { text: "Measure focal length", notes: "Use the convex lens" } });
  assert.equal(r.status, 201);
  r = await api("POST", `/lab-reports/${id}/questions`, { token: u.token, body: { text: "Plot 1/u vs 1/v", link: "https://example.com/graph" } });
  r = await api("POST", `/lab-reports/${id}/questions`, { token: u.token, body: { text: "Error analysis" } });
  const [q1, q2, q3] = r.body.data.questions;
  assert.equal(r.body.data.progress.total, 3);

  r = await api("PUT", `/lab-reports/${id}/questions/${q1._id}`, { token: u.token, body: { done: true } });
  r = await api("PUT", `/lab-reports/${id}/questions/${q2._id}`, { token: u.token, body: { done: true, notes: "Graph attached" } });
  assert.deepEqual(r.body.data.progress, { done: 2, total: 3, percent: 67 });
  assert.equal(r.body.data.questions[1].notes, "Graph attached");

  r = await api("DELETE", `/lab-reports/${id}/questions/${q3._id}`, { token: u.token });
  assert.deepEqual(r.body.data.progress, { done: 2, total: 2, percent: 100 });

  assert.equal((await api("PUT", `/lab-reports/${id}/questions/${q1._id}`, { token: u.token, body: {} })).status, 400);
  assert.equal((await api("POST", `/lab-reports/${id}/questions`, { token: u.token, body: { text: "" } })).status, 400);
});

test("lab report questions are private to the owner", async () => {
  const a = await newUser();
  const b = await newUser();
  const s = (await subject(a.token, "Chem Lab")).body.data._id;
  const id = (await api("POST", "/lab-reports", { token: a.token, body: { title: "Titration", subject: s, dueDate: "2026-12-15" } })).body.data._id;
  const q = (await api("POST", `/lab-reports/${id}/questions`, { token: a.token, body: { text: "Q1" } })).body.data.questions[0]._id;
  assert.equal((await api("POST", `/lab-reports/${id}/questions`, { token: b.token, body: { text: "spam" } })).status, 404);
  assert.equal((await api("PUT", `/lab-reports/${id}/questions/${q}`, { token: b.token, body: { done: true } })).status, 404);
  assert.equal((await api("DELETE", `/lab-reports/${id}/questions/${q}`, { token: b.token })).status, 404);
  assert.equal((await api("GET", `/lab-reports/${id}`, { token: b.token })).status, 404);
  assert.equal((await api("PUT", `/lab-reports/not-an-id/questions/${q}`, { token: a.token, body: { done: true } })).status, 404);
});

test("a subject with lab reports cannot be deleted", async () => {
  const u = await newUser();
  const s = (await subject(u.token, "Bio Lab")).body.data._id;
  await api("POST", "/lab-reports", { token: u.token, body: { title: "Cells", subject: s, dueDate: "2026-12-15" } });
  assert.equal((await api("DELETE", `/subjects/${s}`, { token: u.token })).status, 409);
});

test("work due today is not overdue; work due before today is", async () => {
  const u = await newUser();
  const subject = (await api("POST", "/subjects", { token: u.token, body: { name: "Deadlines", semester: "6" } })).body.data._id;
  const { localToday } = await import("../utils/dates.js");
  const day = (offset: number) => new Date(localToday().getTime() + offset * 86_400_000).toISOString().slice(0, 10);
  const today = await api("POST", "/assignments", { token: u.token, body: { title: "today", subject, dueDate: day(0) } });
  const late = await api("POST", "/lab-reports", { token: u.token, body: { title: "late", subject, dueDate: day(-1) } });
  assert.equal(today.body.data.overdue, false);
  assert.equal(late.body.data.overdue, true);
});

test("labs: topic is stored, status follows the questions, dashboard lists labs with assignments", async () => {
  const u = await newUser();
  const subject = (await api("POST", "/subjects", { token: u.token, body: { name: "Java Programming", semester: "6" } })).body.data._id;
  const lab = (await api("POST", "/lab-reports", { token: u.token, body: { title: "Lab 1 — OOP in Java", description: "Classes, inheritance, polymorphism", subject, dueDate: "2030-01-10" } })).body.data;
  assert.equal(lab.description, "Classes, inheritance, polymorphism");
  assert.equal(lab.status, "pending");
  let l = lab;
  for (const text of ["Create a class and object", "Demonstrate inheritance"]) l = (await api("POST", `/lab-reports/${lab._id}/questions`, { token: u.token, body: { text } })).body.data;
  l = (await api("PUT", `/lab-reports/${lab._id}/questions/${l.questions[0]._id}`, { token: u.token, body: { done: true } })).body.data;
  assert.equal(l.status, "in-progress");
  assert.deepEqual(l.progress, { done: 1, total: 2, percent: 50 });
  l = (await api("PUT", `/lab-reports/${lab._id}/questions/${l.questions[1]._id}`, { token: u.token, body: { done: true } })).body.data;
  assert.equal(l.status, "done");
  // Stored status is kept in step, so the status filter agrees.
  assert.equal((await api("GET", "/lab-reports?status=done", { token: u.token })).body.data.length, 1);
  await api("POST", "/assignments", { token: u.token, body: { title: "Essay", subject, dueDate: "2030-01-05" } });
  await api("POST", "/lab-reports", { token: u.token, body: { title: "Lab 2", subject, dueDate: "2030-01-20" } });
  const up = (await api("GET", "/dashboard", { token: u.token })).body.data.upcomingAssignments;
  assert.deepEqual(up.map((w: { title: string; kind: string }) => `${w.kind}:${w.title}`), ["assignment:Essay", "lab:Lab 2"]);
});

test("free plan: one semester workspace; premium may use more", async () => {
  const u = await newUser();
  assert.equal((await api("POST", "/subjects", { token: u.token, body: { name: "No sem" } })).status, 400);
  assert.equal((await subject(u.token, "Java", "6")).status, 201);
  assert.equal((await subject(u.token, "DBMS", "Semester 6")).status, 201); // same semester, written differently
  const other = await subject(u.token, "Maths", "5");
  assert.equal(other.status, 403);
  assert.match(other.body.error.message, /one semester/);
  // Moving a subject to another semester is refused too.
  const java = (await api("GET", "/subjects", { token: u.token })).body.data.find((s: { name: string }) => s.name === "Java");
  assert.equal((await api("PUT", `/subjects/${java._id}`, { token: u.token, body: { semester: "7" } })).status, 403);
  assert.equal((await api("PUT", `/subjects/${java._id}`, { token: u.token, body: { name: "Java 2" } })).status, 200);

  await grantPremium(u.id, 30, "admin");
  assert.equal((await subject(u.token, "Maths", "5")).status, 201);
});

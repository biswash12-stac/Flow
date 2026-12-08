import assert from "node:assert/strict";
import { test } from "node:test";
import { Types } from "mongoose";
import { api, newUser } from "./harness.js";
import { Expense } from "../moduels/expense/expense.model.js";
import { grantPremium } from "../utils/entitlements.js";

const tx = (token: string, body: object) => api("POST", "/expenses", { token, body });

test("income and expense transactions; a legacy record without type counts as expense", async () => {
  const u = await newUser();
  // Simulates a record saved before income existed: no `type` field at all.
  await Expense.collection.insertOne({ owner: new Types.ObjectId(u.id), amount: 300, category: "food", note: "old", date: new Date("2026-11-05"), createdAt: new Date(), updatedAt: new Date() });
  assert.equal((await tx(u.token, { type: "income", amount: 5000, category: "allowance", date: "2026-11-01" })).status, 201);
  assert.equal((await tx(u.token, { amount: 1200, category: "rent", date: "2026-11-10" })).status, 201); // type defaults to expense
  await tx(u.token, { type: "expense", amount: 99, category: "food", date: "2026-12-02" }); // other month

  const nov = await api("GET", "/expenses/reports/monthly?month=2026-11", { token: u.token });
  assert.equal(nov.status, 200);
  assert.deepEqual(nov.body.data, { month: "2026-11", income: 5000, expense: 1500, balance: 3500, count: 3 });

  const onlyExpenses = await api("GET", "/expenses?type=expense", { token: u.token });
  assert.equal(onlyExpenses.body.data.length, 3);
  const onlyIncome = await api("GET", "/expenses?type=income", { token: u.token });
  assert.equal(onlyIncome.body.data.length, 1);
});

test("category must match the transaction type, on create and on edit", async () => {
  const u = await newUser();
  assert.equal((await tx(u.token, { type: "income", amount: 10, category: "food", date: "2026-11-01" })).status, 400);
  assert.equal((await tx(u.token, { type: "expense", amount: 10, category: "salary", date: "2026-11-01" })).status, 400);
  const income = (await tx(u.token, { type: "income", amount: 10, category: "gift", date: "2026-11-01" })).body.data._id;
  assert.equal((await api("PUT", `/expenses/${income}`, { token: u.token, body: { category: "rent" } })).status, 400);
  assert.equal((await api("PUT", `/expenses/${income}`, { token: u.token, body: { type: "expense", category: "rent" } })).status, 200);
  assert.equal((await tx(u.token, { amount: -5, category: "food", date: "2026-11-01" })).status, 400);
});

test("monthly report validates the month", async () => {
  const u = await newUser();
  assert.equal((await api("GET", "/expenses/reports/monthly?month=2026-13", { token: u.token })).status, 400);
  assert.equal((await api("GET", "/expenses/reports/monthly", { token: u.token })).status, 200);
});

test("free plan: weekly and category reports are refused (403); summary hides categories", async () => {
  const u = await newUser();
  await tx(u.token, { amount: 50, category: "food", date: "2026-11-01" });
  assert.equal((await api("GET", "/expenses/reports/weekly", { token: u.token })).status, 403);
  assert.equal((await api("GET", "/expenses/reports/categories?month=2026-11", { token: u.token })).status, 403);
  assert.equal((await api("GET", "/analytics/expenses", { token: u.token })).status, 403);
  const summary = await api("GET", "/expenses/summary", { token: u.token });
  assert.equal(summary.body.data.expense, 50);
  assert.equal(summary.body.data.byCategory, null);
});

test("premium: weekly report and category breakdown (expenses only)", async () => {
  const u = await newUser();
  await grantPremium(u.id, 30, "admin");
  const today = new Date().toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  await tx(u.token, { amount: 200, category: "food", date: today });
  await tx(u.token, { amount: 100, category: "transport", date: today });
  await tx(u.token, { amount: 50, category: "food", date: today });
  await tx(u.token, { type: "income", amount: 1000, category: "salary", date: today });

  const weekly = await api("GET", "/expenses/reports/weekly?weeks=4", { token: u.token });
  assert.equal(weekly.status, 200);
  assert.equal(weekly.body.data.length, 4);
  assert.deepEqual({ ...weekly.body.data[3], weekStart: undefined }, { weekStart: undefined, income: 1000, expense: 350, balance: 650, count: 4 });

  const cats = await api("GET", `/expenses/reports/categories?month=${month}`, { token: u.token });
  assert.deepEqual(cats.body.data.categories, [
    { category: "food", total: 250, count: 2 },
    { category: "transport", total: 100, count: 1 },
  ]);
  assert.equal((await api("GET", "/analytics/expenses", { token: u.token })).status, 200);
  assert.equal((await api("GET", "/expenses/reports/weekly?weeks=999", { token: u.token })).status, 400);
});

test("reports only ever include the caller's own transactions", async () => {
  const a = await newUser();
  const b = await newUser();
  await tx(a.token, { type: "income", amount: 777, category: "gift", date: "2026-10-03" });
  const rb = await api("GET", "/expenses/reports/monthly?month=2026-10", { token: b.token });
  assert.deepEqual(rb.body.data, { month: "2026-10", income: 0, expense: 0, balance: 0, count: 0 });
});

test("goals can be about anything: category stored, filtered and validated", async () => {
  const u = await newUser();
  const deadline = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  const save = await api("POST", "/goals", { token: u.token, body: { title: "Save for a laptop", category: "savings", targetValue: 60000, unit: "Rs", deadline } });
  assert.equal(save.status, 201);
  assert.equal(save.body.data.category, "savings");
  const read = await api("POST", "/goals", { token: u.token, body: { title: "Read novels", targetValue: 5, unit: "books", deadline } });
  assert.equal(read.body.data.category, "other"); // older clients without a category
  assert.equal((await api("POST", "/goals", { token: u.token, body: { title: "x", category: "gaming", targetValue: 1, deadline } })).status, 400);
  const only = await api("GET", "/goals?category=savings", { token: u.token });
  assert.deepEqual(only.body.data.map((g: { title: string }) => g.title), ["Save for a laptop"]);
});

test("skill and reading goals need no target; they complete when marked done", async () => {
  const u = await newUser();
  const deadline = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  const skill = await api("POST", "/goals", { token: u.token, body: { title: "Learn React", category: "skill", deadline } });
  assert.equal(skill.status, 201);
  assert.equal(skill.body.data.targetValue, null);
  assert.equal(skill.body.data.percent, 0);
  const book = await api("POST", "/goals", { token: u.token, body: { title: "Muna Madan", category: "reading", currentValue: 40, unit: "pages", deadline } });
  assert.equal(book.body.data.percent, 0);
  const done = await api("PUT", `/goals/${skill.body.data._id}`, { token: u.token, body: { status: "completed" } });
  assert.equal(done.body.data.percent, 100);
  const stats = await api("GET", "/analytics/goals", { token: u.token });
  assert.equal(stats.status, 200);
  assert.equal(stats.body.data.averageProgress, 0); // only the unfinished book is active
});

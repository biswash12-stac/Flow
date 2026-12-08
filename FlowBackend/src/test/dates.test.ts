import assert from "node:assert/strict";
import { test } from "node:test";

process.env.PORT ??= "0";
process.env.JWT_SECRET ??= "unit-test-secret";
process.env.JWT_EXPIRES_IN ??= "1h";
process.env.MONGODB_URI ??= "mongodb://127.0.0.1:27017/unused";
const { isOverdue, localToday, mondayOf } = await import("../utils/dates.js");

// A deadline picked as 2026-12-03 is stored as 2026-12-03T00:00:00Z.
const due = new Date("2026-12-03T00:00:00Z");
const NPT = "Asia/Kathmandu"; // UTC+05:45

test("Nepal: work due today stays due all local day and is overdue from local midnight", () => {
  // 00:00 Nepal on Dec 3 = 18:15 UTC Dec 2.
  assert.equal(localToday(new Date("2026-12-02T18:15:00Z"), NPT).toISOString(), "2026-12-03T00:00:00.000Z");
  // 23:59 Nepal on Dec 3 = 18:14 UTC Dec 3: still due today.
  assert.equal(isOverdue(due, false, new Date("2026-12-03T18:14:59Z")), false);
  // 00:00 Nepal on Dec 4 = 18:15 UTC Dec 3: overdue.
  assert.equal(isOverdue(due, false, new Date("2026-12-03T18:15:00Z")), true);
  // The old bug: 05:44 Nepal on Dec 4 was treated as still due.
  assert.equal(isOverdue(due, false, new Date("2026-12-03T23:59:00Z")), true);
  // Before local midnight Dec 3 (e.g. 23:00 Nepal Dec 2) it is not overdue either.
  assert.equal(isOverdue(due, false, new Date("2026-12-02T17:15:00Z")), false);
  assert.equal(isOverdue(due, true, new Date("2027-01-01T00:00:00Z")), false);
});

test("local weeks start on Monday", () => {
  // Thursday 2026-12-03 -> Monday 2026-11-30.
  assert.equal(mondayOf(new Date("2026-12-03T00:00:00Z")).toISOString().slice(0, 10), "2026-11-30");
  assert.equal(mondayOf(new Date("2026-11-30T00:00:00Z")).toISOString().slice(0, 10), "2026-11-30");
  assert.equal(mondayOf(new Date("2026-12-06T00:00:00Z")).toISOString().slice(0, 10), "2026-11-30");
});

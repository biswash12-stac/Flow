import assert from "node:assert/strict";
import { test } from "node:test";
import { estimateKcal, MET, weightFor } from "../utils/calories.js";

test("MET formula gives known values", () => {
  // 30 min running at 70 kg: 8.0 × 3.5 × 70 × 30 / 200 = 294.
  assert.equal(estimateKcal(MET.running, 70, 30), 294);
  // 60 min walking at 60 kg: 3.5 × 3.5 × 60 × 60 / 200 = 220.5 -> 221 (rounded).
  assert.equal(estimateKcal(MET.walking, 60, 60), 221);
  assert.equal(estimateKcal(MET.yoga, 55, 0), 0);
});

test("weight used is the latest entry on or before the workout, else the earliest", () => {
  const w = [
    { date: new Date("2026-11-01T00:00:00Z"), weightKg: 72 },
    { date: new Date("2026-11-20T00:00:00Z"), weightKg: 70 },
  ];
  assert.equal(weightFor(new Date("2026-11-25T00:00:00Z"), w), 70);
  assert.equal(weightFor(new Date("2026-11-20T00:00:00Z"), w), 70);
  assert.equal(weightFor(new Date("2026-11-10T00:00:00Z"), w), 72);
  assert.equal(weightFor(new Date("2026-10-01T00:00:00Z"), w), 72);
  assert.equal(weightFor(new Date("2026-10-01T00:00:00Z"), []), null);
});

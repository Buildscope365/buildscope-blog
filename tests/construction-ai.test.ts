import test from "node:test";
import assert from "node:assert/strict";
import { assess, change } from "../src/lib/construction-ai/model.ts";
const base = {
  years: 2,
  days: 100,
  output: 10,
  workers: 2,
  wage: 100,
  plant: 20,
  rework: 1000,
  down: 500,
  Robot: 5000,
  "Site trial / pilot": 1000,
  Maintenance: 500,
  gain: 25,
  labourCut: 50,
  plantCut: 10,
  reworkCut: 20,
  downCut: 20,
};
test("cost bridge, baseline, direct savings and output", () => {
  const r = assess(base);
  assert.deepEqual(
    [r.initial, r.deployment, r.upfront, r.opex, r.tco],
    [5000, 1000, 6000, 500, 7000],
  );
  assert.deepEqual(
    [r.output, r.after, r.baseline, r.aiLabour],
    [1000, 1250, 23500, 10000],
  );
  assert.deepEqual(
    [r.labourSaving, r.plantSaving, r.reworkSaving, r.downSaving],
    [10000, 200, 200, 100],
  );
  assert.deepEqual(
    [r.benefit, r.net, r.payback, r.roi],
    [10500, 10000, 0.6, 200],
  );
  assert.equal(r.beforeUnit, 23.5);
  assert.equal(r.afterUnit, 10.8);
});
test("escalation and one-off programme benefit", () => {
  const r = assess({
    ...base,
    escalation: 10,
    duration: 20,
    aiDuration: 15,
    prelim: 100,
  });
  assert.equal(r.tco, 7050);
  assert.equal(r.programme, 500);
  assert.equal(r.totalBenefit, 21500);
  assert.equal(
    assess({ ...base, duration: 20, saved: 0, prelim: 100 }).programme,
    0,
  );
});
test("output becomes cash only with a contribution per additional unit", () => {
  assert.equal(assess({ ...base, gain: 5000 }).net, 10000);
  assert.equal(assess({ ...base, margin: 4 }).extra, 1000);
});
for (const [label, overrun, cut, upfront, net] of [
  ["Worst", 50, 0, 9000, 0],
  ["Base", 0, 50, 6000, 10000],
  ["Best", -20, 100, 4800, 20000],
] as const)
  test(label + " scenario", () => {
    const r = assess({ ...base, overrun, labourCut: cut });
    assert.equal(r.upfront, upfront);
    assert.equal(r.net, net);
  });
test("zero or negative benefit and undefined ratios", () => {
  const r = assess({ years: 1, days: 1, output: 1 });
  assert.equal(r.roi, null);
  assert.equal(r.payback, null);
  assert.equal(r.afterUnit, 0);
  const loss = assess({ years: 1, days: 1, output: 1, Maintenance: 20 });
  assert.equal(loss.payback, null);
  assert.equal(loss.roi, -100);
  assert.equal(assess({ ...base, gain: -100 }).afterUnit, null);
  assert.equal(change(0, 5), null);
});
const invalidCases: Record<string, number>[] = [
  { output: 0 },
  { Robot: -1 },
  { gain: -101 },
  { labourCut: 101 },
  { years: 0 },
  { days: 367 },
  { wage: Infinity },
  { aiDuration: 20 },
];
for (const invalid of invalidCases)
  test("reject " + JSON.stringify(invalid), () =>
    assert.throws(() => assess({ ...base, ...invalid })),
  );
test("daily cost control total replaces the itemised total exactly once", () => {
  assert.equal(assess({ ...base, currentDay: 300 }).baseline, 31500);
  assert.throws(() => assess({ ...base, currentDay: 100 }));
});

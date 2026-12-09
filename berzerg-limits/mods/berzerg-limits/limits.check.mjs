// node limits.check.mjs: checks for the pure helpers in limits.js
import assert from "node:assert/strict";
import { alerts, cells, until } from "./limits.js";

const now = 1000;
const w = (used, mins, resetsAt = 5000) => ({ usedPercentage: used, windowMinutes: mins, resetsAt });

// alerts: one toast per crossed threshold and window
const fired = {};
const one = { providers: [{ ProviderID: "codex", Primary: w(55, 300) }] };
assert.equal(alerts(one, now, fired).length, 1, "45% left crosses 50");
assert.equal(alerts(one, now, fired).length, 0, "same threshold is not repeated");
assert.equal(alerts({ providers: [{ ProviderID: "codex", Primary: w(85, 300) }] }, now, fired)[0].level, "info", "15% left");
assert.equal(alerts({ providers: [{ ProviderID: "codex", Primary: w(92, 300) }] }, now, fired)[0].level, "warning", "8% left");
assert.equal(alerts({ providers: [{ ProviderID: "codex", Primary: w(55, 300, 999) }] }, now, {}).length, 0, "past window is quiet");
console.log("alerts ok");

// until: days, rounded-up hours, minutes
assert.equal(until(3 * 86400 + 5), "3d");
assert.equal(until(2 * 3600 + 50 * 60), "3h", "hours round up");
assert.equal(until(5 * 3600), "5h", "whole hours stay");
assert.equal(until(40 * 60), "40m");
assert.equal(until(0), "soon");
console.log("until ok");

// cells: windows by length, not by slot
const c = cells({ providers: [
  { ProviderID: "claude", Label: "claude-work", Primary: w(6, 300, now + 3960), Secondary: w(5, 10080) },
  { ProviderID: "claude-personal", Label: "claude-mine", Secondary: w(21, 10080) },
  { ProviderID: "agy", PlanType: "Antigravity Starter Quota", Primary: w(23, 10080), Secondary: w(90, 10080) },
  { ProviderID: "kilo", Primary: null, Secondary: null },
  { ProviderID: "codex", PlanType: "Plus", Primary: w(97, 300, 500), Secondary: w(85, 10080) },
] }, now);
assert.deepEqual(c.map(x => x.name), ["claude-work", "claude-mine", "agy", "codex"], "empty providers skipped");
assert.deepEqual([c[0].five.left, c[0].week.left, c[0].five.reset], [94, 95, "2h"]);
assert.deepEqual(c[1].five, { left: 100, reset: null }, "unstarted 5h window is full");
assert.equal(c[2].five, null, "agy has no 5h window");
assert.equal(c[2].week.left, 77, "agy: first weekly pool only");
assert.deepEqual(c[3].five, { left: 100, reset: null }, "past window is full");
assert.deepEqual(c.map(x => x.plan), [null, null, "starter", "plus"], "plan from PlanType, short and lowercase");
assert.deepEqual(cells({ providers: [{ ProviderID: "codex", Primary: { windowMinutes: 300 }, Secondary: w(30, 10080) }] }, now)[0].five,
  { left: 100, reset: null }, "a 5h window without usedPercentage counts as not started, never NaN");
assert.equal(cells({ providers: [{ ProviderID: "agy", Primary: { windowMinutes: 10080 } }] }, now).length, 0, "no usable window, no cell");
console.log("cells ok");

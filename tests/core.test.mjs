import assert from "node:assert/strict";
import test from "node:test";
import {
  createInitialData,
  getDayLog,
  getTodayRoutines,
  localDateKey,
  reorderRoutines,
  toggleCompleted,
  validateBackup,
} from "../routine-core.js";

test("initial data is valid and contains gentle samples", () => {
  const data = createInitialData();
  assert.equal(validateBackup(data), true);
  assert.equal(data.routines.length, 5);
  assert.equal(getTodayRoutines(data, new Date(2026, 6, 29)).length, 5);
});

test("local date key uses local calendar date", () => {
  assert.equal(localDateKey(new Date(2026, 6, 9, 23, 58)), "2026-07-09");
});

test("completion can be checked and undone", () => {
  const key = "2026-07-29";
  const source = createInitialData();
  const id = source.routines[0].id;
  const checked = toggleCompleted(source, key, id);
  assert.deepEqual(getDayLog(checked, key).completedIds, [id]);
  const undone = toggleCompleted(checked, key, id);
  assert.deepEqual(getDayLog(undone, key).completedIds, []);
});

test("reorder preserves items and rewrites order", () => {
  const source = createInitialData();
  const first = source.routines[0].id;
  const third = source.routines[2].id;
  const changed = reorderRoutines(source, first, third);
  const ordered = [...changed.routines].sort((a, b) => a.order - b.order);
  assert.equal(ordered[2].id, first);
  assert.deepEqual(ordered.map((item) => item.order), [0, 1, 2, 3, 4]);
});

test("weekday filtering only returns scheduled routines", () => {
  const source = createInitialData();
  source.routines[0].days = [1];
  assert.equal(getTodayRoutines(source, new Date(2026, 6, 27)).length, 5);
  assert.equal(getTodayRoutines(source, new Date(2026, 6, 28)).length, 4);
});

import test from "node:test";
import assert from "node:assert/strict";
import { calculateProgramProgress } from "../src/backend/lib/programProgress.ts";

const course = (courseId, status, percent = 0) => ({ courseId, status, percent, completed: status === "completed" });

test("program completion needs every course once", () => {
  const result = calculateProgramProgress([
    course("a", "completed", 100), course("b", "completed", 100), course("c", "active", 80),
  ]);
  assert.equal(result.total, 3);
  assert.equal(result.completed, 2);
  assert.equal(result.percent, 67);
  assert.equal(result.eligible, false);
  assert.deepEqual(result.remaining, ["c"]);
});

test("missing enrollment blocks program credential", () => {
  const result = calculateProgramProgress([course("a", "completed", 100), course("b", "missing")]);
  assert.equal(result.eligible, false);
  assert.deepEqual(result.remaining, ["b (not enrolled)"]);
});

test("retry and extra credit cannot inflate program completion", () => {
  const result = calculateProgramProgress([course("a", "completed", 100), course("a", "completed", 100)]);
  assert.equal(result.total, 2);
  assert.equal(result.completed, 2);
  assert.equal(result.eligible, true);
});

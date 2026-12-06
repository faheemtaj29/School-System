import assert from "node:assert/strict";
import test from "node:test";
import { formatAcademicClassLabel } from "../src/backend/lib/academicClassLabel.ts";

test("formats populated class labels", () => {
  assert.equal(formatAcademicClassLabel({ name: "Class 1", section: "A" }), "Class 1-A");
  assert.equal(formatAcademicClassLabel({ name: "Class 1" }), "Class 1");
});

test("labels missing populated class references explicitly", () => {
  assert.equal(formatAcademicClassLabel(null), "Unknown class");
  assert.equal(formatAcademicClassLabel(undefined), "Unknown class");
  assert.equal(formatAcademicClassLabel({}), "Unknown class");
});

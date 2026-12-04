import test from "node:test";
import assert from "node:assert/strict";

import { attendanceSchema } from "../src/backend/validators/attendance.validator.ts";

test("attendance sheets cannot be empty", () => {
  const result = attendanceSchema.safeParse({
    classId: "class-1",
    date: "2026-12-04",
    records: [],
  });

  assert.equal(result.success, false);
  if (!result.success) {
    assert.match(result.error.issues[0].message, /at least one student/i);
  }
});

test("attendance sheets accept one valid student record", () => {
  const result = attendanceSchema.safeParse({
    classId: "class-1",
    date: "2026-12-04",
    records: [{ studentId: "student-1", status: "present" }],
  });

  assert.equal(result.success, true);
});

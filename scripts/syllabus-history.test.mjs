import test from "node:test";
import assert from "node:assert/strict";
import {
  SYLLABUS_REVISION_LIMIT,
  appendSyllabusRevision,
  normaliseAcademicYear,
  restorableSyllabusFields,
  summariseSyllabusRevision,
} from "../src/backend/lib/syllabusHistory.ts";

const unit = (no, title) => ({
  no,
  title,
  topics: ["Topic " + no],
  term: "first",
  weekFrom: no,
  weekTo: no,
  status: "pending",
});

test("the first save has no earlier version to keep", () => {
  const history = appendSyllabusRevision(undefined, {
    title: "Mathematics 5-A", totalWeeks: 36, units: [unit(1, "Numbers")],
  });
  assert.equal(history.length, 1);
  assert.equal(history[0].snapshot.title, "Mathematics 5-A");
  assert.equal(history[0].action, "save");
  assert.equal(history[0].snapshot.units.length, 1);
});

test("publishing is recorded as a publish action with the replaced state", () => {
  const history = appendSyllabusRevision([], {
    title: "Old", totalWeeks: 30, units: [unit(1, "Old unit")], published: true,
  }, { action: "publish", changedAt: new Date("2026-12-07T08:00:00Z"), changedBy: "user-1" });
  assert.equal(history[0].action, "publish");
  assert.equal(history[0].changedAt.toISOString(), "2026-12-07T08:00:00.000Z");
  assert.equal(history[0].changedBy, "user-1");
  assert.equal(history[0].snapshot.published, true);
});

test("history is capped to the newest versions so the document cannot grow forever", () => {
  let history = [];
  for (let index = 0; index < SYLLABUS_REVISION_LIMIT + 5; index++) {
    history = appendSyllabusRevision(history, { title: "Version " + index, units: [unit(1, "U" + index)] });
  }
  assert.equal(history.length, SYLLABUS_REVISION_LIMIT);
  assert.equal(history[0].snapshot.title, "Version 5");
  assert.equal(history[history.length - 1].snapshot.title, "Version " + (SYLLABUS_REVISION_LIMIT + 4));
});

test("a summary exposes list fields without unit bodies", () => {
  const summary = summariseSyllabusRevision({
    changedAt: "2026-12-06T15:00:00Z",
    action: "restore",
    snapshot: { title: "Science 8", totalWeeks: 36, units: [unit(1, "A"), unit(2, "B")], published: true },
  }, 3);
  assert.deepEqual(summary, {
    index: 3,
    changedAt: "2026-12-06T15:00:00.000Z",
    action: "restore",
    title: "Science 8",
    units: 2,
    totalWeeks: 36,
    published: true,
  });
  assert.equal("snapshot" in summary, false);
});

test("a summary tolerates an incomplete or invalid revision", () => {
  const summary = summariseSyllabusRevision({ changedAt: "not-a-date" }, 0);
  assert.equal(summary.changedAt, "");
  assert.equal(summary.action, "save");
  assert.equal(summary.title, "Syllabus");
  assert.equal(summary.units, 0);
  assert.equal(summary.published, false);
});

test("academic session accepts YYYY-YY and rejects malformed values", () => {
  assert.equal(normaliseAcademicYear("2025-26", "2026-27"), "2025-26");
  assert.equal(normaliseAcademicYear("2026-27", "2026-27"), "2026-27");
  assert.equal(normaliseAcademicYear("", "2026-27"), "2026-27");
  assert.equal(normaliseAcademicYear("2026-28", "2026-27"), "2026-27");
  assert.equal(normaliseAcademicYear("26-27", "2026-27"), "2026-27");
  assert.equal(normaliseAcademicYear(null, "2026-27"), "2026-27");
});

test("only a snapshot with units can be restored", () => {
  assert.equal(restorableSyllabusFields(undefined), null);
  assert.equal(restorableSyllabusFields({ title: "No units" }), null);
  assert.equal(restorableSyllabusFields({ units: [] }), null);
  const restored = restorableSyllabusFields({ title: "Kept", totalWeeks: 34, units: [unit(1, "Kept unit")], published: false });
  assert.ok(restored);
  assert.equal(restored.title, "Kept");
  assert.equal(restored.units.length, 1);
  assert.equal(restored.published, false);
});

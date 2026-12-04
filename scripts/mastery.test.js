const test = require("node:test");
const assert = require("node:assert/strict");

async function load() {
  return import("../src/lib/mastery.mjs");
}

test("levels follow the percentage bands", async () => {
  const { levelForPercent } = await load();
  assert.equal(levelForPercent(95), "mastered");
  assert.equal(levelForPercent(90), "mastered");
  assert.equal(levelForPercent(75), "proficient");
  assert.equal(levelForPercent(55), "familiar");
  assert.equal(levelForPercent(20), "attempted");
  assert.equal(levelForPercent(NaN), "not-started");
});

test("no attempts means not started", async () => {
  const { summarizeAttempts } = await load();
  assert.equal(summarizeAttempts([]).level, "not-started");
  assert.equal(summarizeAttempts(undefined).attempts, 0);
});

test("only the latest three attempts decide the level, and bad data is ignored", async () => {
  const { summarizeAttempts } = await load();
  const result = summarizeAttempts([
    { percent: 10, submittedAt: "2026-01-01" },
    { percent: 80, submittedAt: "2026-01-02" },
    { percent: 90, submittedAt: "2026-01-03" },
    { percent: 100, submittedAt: "2026-01-04" },
    { percent: 500, submittedAt: "2026-01-05" },
    { percent: "x", submittedAt: "2026-01-06" },
  ]);
  assert.equal(result.attempts, 4);
  assert.equal(result.recentAverage, 90);
  assert.equal(result.level, "mastered");
  assert.equal(result.best, 100);
  assert.equal(result.trend, "improving");
});

test("trend shows a decline", async () => {
  const { summarizeAttempts } = await load();
  const result = summarizeAttempts([
    { percent: 90, submittedAt: 1 },
    { percent: 60, submittedAt: 2 },
  ]);
  assert.equal(result.trend, "declining");
});

test("heat map flags weak quizzes and keeps students separate", async () => {
  const { buildHeatMap } = await load();
  const map = buildHeatMap(
    [{ id: "q1", title: "Fractions" }, { id: "q2", title: "Decimals" }],
    [{ id: "s1", name: "Ali" }, { id: "s2", name: "Sara" }, { id: "s3", name: "Omar" }],
    [
      { quizId: "q1", studentId: "s1", percent: 30, submittedAt: 1 },
      { quizId: "q1", studentId: "s2", percent: 40, submittedAt: 1 },
      { quizId: "q1", studentId: "s3", percent: 95, submittedAt: 1 },
      { quizId: "q2", studentId: "s1", percent: 85, submittedAt: 1 },
    ],
  );
  assert.equal(map.rows[0].cells[0].level, "attempted");
  assert.equal(map.rows[2].cells[0].level, "mastered");
  assert.equal(map.rows[1].cells[1].level, "not-started");
  assert.equal(map.topics[0].weakStudents, 2);
  assert.equal(map.topics[0].weakShare, 67);
  assert.equal(map.topics[1].studentsStarted, 1);
});

test("weekly summary counts quizzes and attendance", async () => {
  const { weeklySummary } = await load();
  const summary = weeklySummary(
    [{ percent: 80, passed: true }, { percent: 40, passed: false }],
    ["present", "present", "late", "absent", "excused"],
  );
  assert.equal(summary.quizzesTaken, 2);
  assert.equal(summary.quizzesPassed, 1);
  assert.equal(summary.averagePercent, 60);
  assert.equal(summary.attendance.days, 5);
  assert.equal(summary.attendance.percent, 60);
  const empty = weeklySummary([], []);
  assert.equal(empty.averagePercent, null);
  assert.equal(empty.attendance.percent, null);
});

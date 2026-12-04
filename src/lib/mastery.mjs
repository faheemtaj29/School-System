// Topic mastery rules. Pure functions with no database access, so they are easy to test.
// A "topic" here is one quiz: that is the finest unit the current quiz data records.

export const MASTERY_LEVELS = ["not-started", "attempted", "familiar", "proficient", "mastered"];

/** Level from a percentage (0-100). Thresholds are deliberately simple and explainable. */
export function levelForPercent(percent) {
  if (!Number.isFinite(percent)) return "not-started";
  if (percent >= 90) return "mastered";
  if (percent >= 70) return "proficient";
  if (percent >= 50) return "familiar";
  return "attempted";
}

/**
 * Summarise one student's attempts on one quiz.
 * attempts: [{ percent: number, submittedAt: Date|string|number }]
 * Uses the average of the latest three attempts, so one lucky or unlucky try does not decide.
 */
export function summarizeAttempts(attempts) {
  const valid = (attempts || [])
    .map((a) => ({ percent: Number(a?.percent), at: new Date(a?.submittedAt).getTime() }))
    .filter((a) => Number.isFinite(a.percent) && a.percent >= 0 && a.percent <= 100)
    .sort((a, b) => (Number.isFinite(a.at) ? a.at : 0) - (Number.isFinite(b.at) ? b.at : 0));
  if (!valid.length) return { level: "not-started", attempts: 0, recentAverage: null, best: null, trend: "none" };
  const recent = valid.slice(-3);
  const recentAverage = Math.round(recent.reduce((sum, a) => sum + a.percent, 0) / recent.length);
  const best = Math.max(...valid.map((a) => a.percent));
  let trend = "steady";
  if (valid.length >= 2) {
    const delta = valid[valid.length - 1].percent - valid[valid.length - 2].percent;
    trend = delta >= 10 ? "improving" : delta <= -10 ? "declining" : "steady";
  }
  return { level: levelForPercent(recentAverage), attempts: valid.length, recentAverage, best, trend };
}

/**
 * Class heat map for one course.
 * quizzes: [{ id, title }], students: [{ id, name }],
 * attempts: [{ quizId, studentId, percent, submittedAt }]
 * Returns each student's level per quiz, and each quiz's weakness (share of started students still "attempted").
 */
export function buildHeatMap(quizzes, students, attempts) {
  const byKey = new Map();
  for (const a of attempts || []) {
    const key = `${a.studentId}|${a.quizId}`;
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(a);
  }
  const rows = (students || []).map((s) => ({
    studentId: String(s.id),
    name: s.name,
    cells: (quizzes || []).map((q) => ({
      quizId: String(q.id),
      ...summarizeAttempts(byKey.get(`${s.id}|${q.id}`) || []),
    })),
  }));
  const topics = (quizzes || []).map((q, index) => {
    const cells = rows.map((r) => r.cells[index]);
    const started = cells.filter((c) => c.level !== "not-started");
    const weak = started.filter((c) => c.level === "attempted").length;
    return {
      quizId: String(q.id),
      title: q.title,
      studentsStarted: started.length,
      studentsTotal: cells.length,
      weakStudents: weak,
      weakShare: started.length ? Math.round((weak / started.length) * 100) : 0,
    };
  });
  return { rows, topics };
}

/**
 * Short weekly summary for a parent.
 * attempts: [{ percent, passed, submittedAt }] already limited to the week.
 * attendance: ["present" | "absent" | "late" | "excused"]
 */
export function weeklySummary(attempts, attendance) {
  const list = (attempts || []).filter((a) => Number.isFinite(Number(a?.percent)));
  const average = list.length ? Math.round(list.reduce((s, a) => s + Number(a.percent), 0) / list.length) : null;
  const count = (status) => (attendance || []).filter((s) => s === status).length;
  const days = (attendance || []).length;
  const attended = count("present") + count("late");
  return {
    quizzesTaken: list.length,
    quizzesPassed: list.filter((a) => a.passed).length,
    averagePercent: average,
    attendance: {
      days,
      present: count("present"),
      late: count("late"),
      absent: count("absent"),
      excused: count("excused"),
      percent: days ? Math.round((attended / days) * 100) : null,
    },
  };
}

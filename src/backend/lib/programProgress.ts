export type ProgramCourseProgress = {
  courseId: string;
  code?: string;
  title?: string;
  status: "missing" | "pending" | "active" | "completed" | "not-selected";
  percent: number;
  completed: boolean;
};

/** One program counts its courses once each; retries cannot inflate completion. */
export function calculateProgramProgress(courses: ProgramCourseProgress[], minimumPercent = 100) {
  const total = courses.length;
  const completedCourses = courses.filter((course) => course.status === "completed" || course.percent >= Math.min(100, Math.max(1, minimumPercent)));
  const completed = completedCourses.length;
  const remaining = courses
    .filter((course) => !completedCourses.some((done) => done.courseId === course.courseId))
    .map((course) => `${course.code || course.title || course.courseId}${course.status === "missing" ? " (not enrolled)" : ""}`);
  return {
    total,
    completed,
    percent: total ? Math.round((completed / total) * 100) : 0,
    eligible: total > 0 && completed === total,
    remaining,
  };
}

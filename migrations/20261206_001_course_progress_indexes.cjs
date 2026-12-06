/**
 * Course progress storage for v0.4.1.
 *
 * Progress is keyed by enrollment so retries cannot create multiple records.
 * Course/student indexes support the learner progress panel and teacher roster.
 */
module.exports = {
  id: "20261206_001_course_progress_indexes",
  description: "Create course progress lookup indexes",
  async up(db) {
    const progress = db.collection("courseprogresses");
    await progress.createIndex({ enrollmentId: 1 }, { unique: true });
    await progress.createIndex({ courseId: 1, lastActivityAt: -1 });
    await progress.createIndex({ studentId: 1, lastActivityAt: -1 });
  },
};

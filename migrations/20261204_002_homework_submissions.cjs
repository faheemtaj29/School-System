/** Additive indexes for course-linked homework and unique learner submissions. */
module.exports = {
  id: "20261204_002_homework_submissions",
  description: "Index course-linked homework and one preserved submission record per learner/task",
  async up(db) {
    const found = await db.listCollections({ name: "homeworksubmissions" }, { nameOnly: true }).hasNext();
    if (!found) await db.createCollection("homeworksubmissions");
    const submissions = db.collection("homeworksubmissions");
    const duplicates = await submissions.aggregate([
      { $group: { _id: { homeworkId: "$homeworkId", studentId: "$studentId" }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $limit: 1 },
    ]).toArray();
    if (duplicates.length) throw new Error("Duplicate learner submissions exist for the same homework; resolve them before enabling the unique index.");

    await db.collection("homeworks").createIndex(
      { courseId: 1, lectureId: 1, assignedDate: -1 },
      { name: "homework_course_lecture_date" },
    );
    await submissions.createIndex(
      { homeworkId: 1, studentId: 1 },
      { name: "homework_student_unique", unique: true },
    );
    await submissions.createIndex(
      { homeworkId: 1, status: 1, updatedAt: -1 },
      { name: "homework_submission_review_queue" },
    );
  },
};

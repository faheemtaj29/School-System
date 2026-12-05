/**
 * Index guards for timed/restricted distance-learning quiz attempts.
 * Keeps submitted history and refuses to discard duplicate open work.
 */
module.exports = {
  id: "20261204_001_quiz_attempt_guards",
  description: "Serialize open quiz attempts and index learner attempt history",
  async up(db) {
    const found = await db.listCollections({ name: "quizattempts" }, { nameOnly: true }).hasNext();
    if (!found) await db.createCollection("quizattempts");
    const collection = db.collection("quizattempts");
    const indexes = await collection.indexes();
    const duplicates = await collection.aggregate([
      { $match: { status: "in-progress" } },
      { $group: { _id: { quizId: "$quizId", studentId: "$studentId" }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $limit: 1 },
    ]).toArray();
    if (duplicates.length) {
      throw new Error("Duplicate open quiz attempts exist; resolve them before enabling the one-open-attempt constraint.");
    }

    const legacy = indexes.find((index) => index.name === "quizId_1_studentId_1");
    if (legacy) await collection.dropIndex(legacy.name);

    await collection.createIndex(
      { quizId: 1, studentId: 1, submittedAt: -1 },
      { name: "quiz_attempt_history" },
    );
    await collection.createIndex(
      { quizId: 1, studentId: 1 },
      { name: "one_open_quiz_attempt_per_student", unique: true, partialFilterExpression: { status: "in-progress" } },
    );
  },
};

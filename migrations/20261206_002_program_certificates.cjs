/**
 * Program certificate storage for the distance-learning catalogue.
 *
 * Programs group existing courses; awards are additive and never modify course records.
 */
module.exports = {
  id: "20261206_002_program_certificates",
  description: "Create program and program award indexes",
  async up(db) {
    await db.collection("programs").createIndex({ code: 1 }, { unique: true });
    await db.collection("programs").createIndex({ status: 1, code: 1 });
    await db.collection("programawards").createIndex({ awardNo: 1 }, { unique: true });
    await db.collection("programawards").createIndex(
      { programId: 1, studentId: 1 },
      { unique: true, partialFilterExpression: { status: "issued" }, name: "one_program_award_per_learner" }
    );
    await db.collection("programawards").createIndex({ studentId: 1, issueDate: -1 });
  },
};

/**
 * Release-audit storage.
 *
 * Every future release can add its own migrations in this folder. This first
 * migration creates a small, isolated collection that records schema changes
 * and keeps the release pipeline testable without touching school records.
 */
module.exports = {
  id: "20261202_001_release_audit",
  description: "Create release audit indexes and schema marker",
  async up(db) {
    const collection = db.collection("releaseAudit");
    await collection.createIndex({ version: 1, appliedAt: -1 });
    await collection.createIndex({ appliedAt: -1 });
    await collection.updateOne(
      { _id: "schema" },
      { $set: { schemaVersion: 1, updatedAt: new Date() } },
      { upsert: true },
    );
  },
};

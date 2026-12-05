/** Archive duplicate derived result rows while retaining the newest public copy. */
module.exports = {
  id: "20261205_001_unique_exam_result_sources",
  description: "Archive repeated exam result projections and enforce unique source identities",
  async up(db) {
    const exams = db.collection("exams");
    const archive = db.collection("examResultDuplicateArchive");
    const sourced = { sourceKey: { $type: "string", $gt: "" } };
    const duplicateKeys = exams.aggregate([
      { $match: sourced },
      { $group: { _id: "$sourceKey", count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
    ], { allowDiskUse: true });

    for await (const { _id: sourceKey } of duplicateKeys) {
      const rows = exams.find({ sourceKey }).sort({ updatedAt: -1, _id: -1 });
      const retained = await rows.next();
      if (!retained) continue;
      for await (const row of rows) {
        await archive.updateOne({ _id: row._id }, {
          $setOnInsert: { retainedExamId: retained._id, sourceKey, archivedAt: new Date(), exam: row },
        }, { upsert: true });
        await exams.deleteOne({ _id: row._id, sourceKey });
      }
    }

    await exams.createIndex({ sourceKey: 1 }, {
      name: "unique_exam_result_source",
      unique: true,
      partialFilterExpression: sourced,
    });
    const indexes = await exams.indexes();
    const oldIndex = indexes.find(index => index.name === "sourceKey_1" && index.sparse && !index.unique);
    if (oldIndex) await exams.dropIndex(oldIndex.name);
  },
};

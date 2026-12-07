/** Add repeat-safe recurring fixed-bill draft records to Accounting. */
module.exports = {
  id: "20261205_002_fixed_bill_drafts",
  description: "Create unique recurring fixed-bill draft indexes and generation history",
  async up(db) {
    const bills = db.collection("fixedbilldrafts");
    const duplicate = await bills.aggregate([
      { $group: { _id: { branchCode: "$branchCode", name: "$name" }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $limit: 1 },
    ], { allowDiskUse: true }).toArray();
    if (duplicate.length) throw new Error("Duplicate recurring fixed bills remain for a branch. Reconcile them before migration.");
    await bills.createIndex({ branchCode: 1, name: 1 }, {
      name: "unique_fixed_bill_name_by_branch",
      unique: true,
    });
    await bills.createIndex({ branchCode: 1, status: 1, name: 1 }, {
      name: "fixed_bill_branch_status_name",
    });
  },
};

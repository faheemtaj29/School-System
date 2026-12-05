const test = require("node:test");
const assert = require("node:assert/strict");
const migration = require("../migrations/20261205_002_fixed_bill_drafts.cjs");

function fakeDb(duplicates = []) {
  const calls = [];
  const collection = {
    aggregate: () => ({ toArray: async () => duplicates }),
    createIndex: async (keys, options) => calls.push(["index", keys, options]),
  };
  return {
    db: { collection: (name) => { assert.equal(name, "fixedbilldrafts"); return collection; } },
    calls,
  };
}

test("fixed-bill migration adds branch/name uniqueness and query indexes", async () => {
  const { db, calls } = fakeDb();
  await migration.up(db);
  assert.equal(calls.length, 2);
  assert.equal(calls[0][2].unique, true);
  assert.deepEqual(calls[0][1], { branchCode: 1, name: 1 });
});

test("fixed-bill migration refuses duplicate branch/name records", async () => {
  const { db, calls } = fakeDb([{ _id: { branchCode: "MAIN", name: "Rent" }, count: 2 }]);
  await assert.rejects(() => migration.up(db), /Duplicate recurring fixed bills/);
  assert.deepEqual(calls, []);
});

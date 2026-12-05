const test = require("node:test");
const assert = require("node:assert/strict");
const migration = require("../migrations/20261204_002_homework_submissions.cjs");

function fakeDb(duplicate = false) {
  const calls = [];
  const collection = (name) => ({
    createIndex: async (keys, options) => { calls.push(["index", name, keys, options]); },
    aggregate: () => ({ toArray: async () => duplicate && name === "homeworksubmissions" ? [{ _id: "duplicate" }] : [] }),
  });
  return {
    calls,
    db: {
      listCollections: () => ({ hasNext: async () => true }),
      createCollection: async (name) => calls.push(["collection", name]),
      collection,
    },
  };
}

test("homework submission migration adds safe query indexes and a unique learner/task key", async () => {
  const { db, calls } = fakeDb();
  await migration.up(db);
  assert.equal(calls.length, 3);
  assert.equal(calls[1][3].unique, true);
  assert.deepEqual(calls[1][2], { homeworkId: 1, studentId: 1 });
});

test("homework submission migration refuses duplicates without changing indexes", async () => {
  const { db, calls } = fakeDb(true);
  await assert.rejects(() => migration.up(db), /Duplicate learner submissions/);
  assert.deepEqual(calls, []);
});

const test = require("node:test");
const assert = require("node:assert/strict");
const migration = require("../migrations/20261204_001_quiz_attempt_guards.cjs");

function fakeDb({ duplicate = false } = {}) {
  const calls = [];
  const indexes = [{ name: "_id_" }, { name: "quizId_1_studentId_1" }];
  const collection = {
    indexes: async () => indexes,
    dropIndex: async (name) => { calls.push(["drop", name]); indexes.splice(indexes.findIndex((index) => index.name === name), 1); },
    aggregate: () => ({ toArray: async () => duplicate ? [{ _id: "duplicate" }] : [] }),
    createIndex: async (keys, options) => { calls.push(["create", keys, options]); indexes.push({ name: options.name }); },
  };
  const db = {
    listCollections: ({ name }) => ({ hasNext: async () => name === "quizattempts" }),
    createCollection: async (name) => { calls.push(["collection", name]); },
    collection: (name) => { assert.equal(name, "quizattempts"); return collection; },
  };
  return { db, calls };
}

test("quiz attempt migration replaces the loose index with history and one-open-attempt guards", async () => {
  const { db, calls } = fakeDb();
  await migration.up(db);
  assert.deepEqual(calls.map((call) => call[0]), ["drop", "create", "create"]);
  assert.equal(calls[2][2].unique, true);
  assert.deepEqual(calls[2][2].partialFilterExpression, { status: "in-progress" });
  await migration.up(db);
  assert.equal(calls.filter((call) => call[0] === "drop").length, 1);
  assert.equal(calls.filter((call) => call[0] === "create").length, 4);
});

test("quiz attempt migration refuses duplicate open attempts without changing indexes", async () => {
  const { db, calls } = fakeDb({ duplicate: true });
  await assert.rejects(() => migration.up(db), /Duplicate open quiz attempts/);
  assert.deepEqual(calls, []);
});

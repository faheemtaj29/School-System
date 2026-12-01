import test from "node:test";
import assert from "node:assert/strict";
import { buildEntry, nextPatch } from "./auto-notes.mjs";
import { checkReleaseNotes } from "./verify-package.mjs";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

test("next patch version", () => { assert.equal(nextPatch("0.2.9"), "0.2.10"); assert.equal(nextPatch("1.0.0"), "1.0.1"); });
test("notes come from commit messages and satisfy the release gate", () => {
  const entry = buildEntry({ version: "0.2.5", subjects: ["feat: Add hostel fee billing", "Fix login page stuck loading", "Merge branch 'x'", "Update README [skip ci]"] });
  assert.equal(entry.feature, "Add hostel fee billing");
  assert.deepEqual(entry.bugFixes, ["Fix login page stuck loading"]);
  const f = path.join(mkdtempSync(path.join(tmpdir(), "an-")), "r.json");
  writeFileSync(f, JSON.stringify([entry, { version: "0.2.4", publishedAt: "2026-12-01T00:00:00Z", feature: "x", bugFixes: [] }]));
  assert.deepEqual(checkReleaseNotes(f, "0.2.5"), []);
});
test("with no useful commits it still produces valid generic notes", () => {
  const entry = buildEntry({ version: "0.2.5", subjects: [] });
  assert.ok(entry.feature.length >= 10 && entry.bugFixes[0].length >= 10);
});

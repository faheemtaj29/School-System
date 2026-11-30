const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const verifier = path.join(root, "scripts", "db", "verify-backup.js");

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "school-backup-"));
  const file = path.join(dir, "students.ndjson");
  const content = '{"_id":"one","name":"A"}\n{"_id":"two","name":"B"}\n';
  fs.writeFileSync(file, content);
  fs.writeFileSync(path.join(dir, "summary.json"), JSON.stringify({
    encrypted: false,
    collections: [{ name: "students", file: "students.ndjson", documentCount: 2, sha256: crypto.createHash("sha256").update(content).digest("hex") }],
  }));
  return { dir, file };
}

test("backup verifier accepts a complete valid NDJSON backup", () => {
  const { dir } = fixture();
  try {
    const result = spawnSync(process.execPath, [verifier, dir], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Backup verified/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("backup verifier rejects a changed collection", () => {
  const { dir, file } = fixture();
  try {
    fs.appendFileSync(file, '{"_id":"tampered"}\n');
    const result = spawnSync(process.execPath, [verifier, dir], { encoding: "utf8" });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /checksum mismatch/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

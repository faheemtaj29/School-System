import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { checkReleaseNotes, verifyPackage, verifySource } from "./verify-package.mjs";
import { includePublicEntry, includeStandaloneEntry } from "./package-filters.mjs";

const registry = {
  files: ["server.js", "src/backend/data/releases.json"],
  routes: ["api/settings/backups"],
  pages: ["(app)/settings"],
  sourceMarkers: [{ file: "settings.tsx", mustContain: ["SchoolBackups"] }],
  forbidden: ["uploads"],
};
const notes = (v = "1.0.1") => JSON.stringify([{ version: v, publishedAt: "2026-12-02T00:00:00Z", feature: "A real new feature.", bugFixes: ["A real bug fix here."] }, { version: "1.0.0", publishedAt: "2026-12-01T00:00:00Z", feature: "x", bugFixes: [] }]);
const migration = 'module.exports = { id: "20261202_001_test", description: "test", async up(db) { await db.collection("test").createIndex({ at: 1 }); } };';
function addMigrations(put) {
  put("scripts/migrations/run.js", "// check migrations MONGODB_URI\\n");
  put("migrations/20261202_001_test.cjs", migration);
}
function payload(mutate = () => {}) {
  const dir = mkdtempSync(path.join(tmpdir(), "gate-"));
  const put = (rel, text = "x") => { const f = path.join(dir, rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, text); };
  put("server.js"); put("src/backend/data/releases.json", notes());
  put(".next-production/BUILD_ID", "abc"); put(".next-production/static/abc/_buildManifest.js");
  put(".next-production/static/chunks/a.js"); put(".next-production/static/css/a.css");
  put(".next-production/server/app/api/settings/backups/route.js"); put(".next-production/server/app/(app)/settings/page.js");
  addMigrations(put);
  mutate(put, dir);
  return dir;
}

test("a complete package passes", () => {
  const dir = payload();
  assert.deepEqual(verifyPackage({ dir, version: "1.0.1", registry }), []);
  rmSync(dir, { recursive: true });
});
test("missing backups API (the 0.2.x regression) fails", () => {
  const dir = payload((_, d) => rmSync(path.join(d, ".next-production/server/app/api/settings/backups"), { recursive: true }));
  assert.match(verifyPackage({ dir, version: "1.0.1", registry }).join("\n"), /api\/settings\/backups/);
  rmSync(dir, { recursive: true });
});
test("static assets from a different build fail", () => {
  const dir = payload((put) => put(".next-production/BUILD_ID", "zzz"));
  assert.match(verifyPackage({ dir, version: "1.0.1", registry }).join("\n"), /Static assets do not match/);
  rmSync(dir, { recursive: true });
});
test("secrets and uploads must not ship", () => {
  const dir = payload((put) => { put(".env.local", "SECRET=1"); put("uploads/a.pdf"); });
  const errors = verifyPackage({ dir, version: "1.0.1", registry }).join("\n");
  assert.match(errors, /Environment file/); assert.match(errors, /Forbidden item/);
  rmSync(dir, { recursive: true });
});
test("package filters omit uploaded data but retain compiled upload API routes", () => {
  const root = path.resolve("standalone");
  assert.equal(includeStandaloneEntry(path.join(root, "uploads", "student.pdf"), root), false);
  assert.equal(includeStandaloneEntry(path.join(root, "public", "uploads", "student.pdf"), root), false);
  assert.equal(includeStandaloneEntry(path.join(root, ".env.local"), root), false);
  assert.equal(includeStandaloneEntry(path.join(root, ".next-production", "server", "app", "api", "uploads", "lecture", "route.js"), root), true);
  assert.equal(includePublicEntry(path.join("public", "uploads", "student.pdf"), "public"), false);
  assert.equal(includePublicEntry(path.join("public", "logo.svg"), "public"), true);
});
test("release notes need a feature, a bug fix and a higher version", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "notes-")); const f = path.join(dir, "r.json");
  writeFileSync(f, JSON.stringify([{ version: "1.0.1", publishedAt: "2026-12-02", feature: "short", bugFixes: [] }]));
  assert.equal(checkReleaseNotes(f, "1.0.1").length, 2);
  writeFileSync(f, notes("1.0.0")); assert.match(checkReleaseNotes(f, "1.0.0").join(), /higher than/);
  assert.match(checkReleaseNotes(f, "9.9.9").join(), /must start with/);
  rmSync(dir, { recursive: true });
});
test("source gate catches a removed Backups tab", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "src-")); mkdirSync(path.join(dir, "src/backend/data"), { recursive: true });
  writeFileSync(path.join(dir, "src/backend/data/releases.json"), notes());
  writeFileSync(path.join(dir, "settings.tsx"), "no tab here");
  addMigrations((rel, text = "x") => { const f = path.join(dir, rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, text); });
  assert.match(verifySource({ root: dir, version: "1.0.1", registry }).join(), /SchoolBackups/);
  writeFileSync(path.join(dir, "settings.tsx"), "<SchoolBackups />");
  assert.deepEqual(verifySource({ root: dir, version: "1.0.1", registry }), []);
  rmSync(dir, { recursive: true });
});
test("release gate rejects a malformed database migration", () => {
  const dir = payload((_, d) => writeFileSync(path.join(d, "migrations/20261202_001_test.cjs"), 'module.exports = { id: "wrong", up() {} };'));
  const errors = verifyPackage({ dir, version: "1.0.1", registry }).join("\n");
  assert.match(errors, /must export id/);
  assert.match(errors, /must export an up/);
  rmSync(dir, { recursive: true });
});
test("release gate rejects unsupported migration files and folders", () => {
  const dir = payload((put) => {
    put("migrations/migration-0.2.2.ts", "export const up = async () => {};\n");
    put("migrations/archive/readme.txt", "not run by the installed migration runner\n");
  });
  const errors = verifyPackage({ dir, version: "1.0.1", registry }).join("\n");
  assert.match(errors, /Unsupported migration file: migrations\/migration-0\.2\.2\.ts/);
  assert.match(errors, /Unsupported migration directory: migrations\/archive/);
  rmSync(dir, { recursive: true });
});

test("GitHub update failures retain the network cause in UI status and server logs", () => {
  const maintenance = readFileSync(new URL("../../release/runtime/scripts/windows/backup-runtime/maintenance.ps1", import.meta.url), "utf8");
  const helper = readFileSync(new URL("../../release/runtime/scripts/windows/github-release.mjs", import.meta.url), "utf8");
  assert.match(maintenance, /\$Node\s+\$github\s+latest\s+2>&1/);
  assert.match(maintenance, /GitHub release lookup failed \(exit code \$exitCode\): \$detail/);
  assert.match(maintenance, /throw "GitHub release check failed \(exit code \$exitCode\): \$detail"/);
  assert.match(helper, /error\.cause\.code/);
  assert.match(helper, /console\.error\(code \?/);
});

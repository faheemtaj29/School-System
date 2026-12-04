// Release gate: refuses a package (or source tree) that is missing anything the
// installed schools depend on. Runs in CI and locally:
//   node scripts/release/verify-package.mjs --package <extracted-dir> --version 0.2.4
//   node scripts/release/verify-package.mjs --source . --version 0.2.4
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const defaultRegistry = path.join(here, "..", "..", "release", "required-features.json");
const semver = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;

const loadRegistry = (file = defaultRegistry) => JSON.parse(readFileSync(file, "utf8"));
const parts = (v) => v.split(".").map(Number);
const newer = (a, b) => { const x = parts(a), y = parts(b); const i = x.findIndex((n, k) => n !== y[k]); return i !== -1 && x[i] > y[i]; };
const hasFiles = (dir, ext) => {
  if (!existsSync(dir)) return false;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() ? hasFiles(full, ext) : entry.name.endsWith(ext)) return true;
  }
  return false;
};

export function checkReleaseNotes(file, version) {
  const errors = [];
  let list;
  try { list = JSON.parse(readFileSync(file, "utf8")); } catch { return [`releases.json is missing or not valid JSON (${file}).`]; }
  const top = list[0];
  if (!top || top.version !== version) return [`releases.json must start with an entry for ${version}; found ${top?.version ?? "none"}.`];
  if (typeof top.feature !== "string" || top.feature.trim().length < 10) errors.push(`Release ${version} needs a feature description.`);
  if (!Array.isArray(top.bugFixes) || !top.bugFixes.some((x) => typeof x === "string" && x.trim().length >= 10)) {
    errors.push(`Release ${version} needs at least one bug fix (release policy: one feature and one bug fix).`);
  }
  if (Number.isNaN(Date.parse(top.publishedAt))) errors.push(`Release ${version} has an invalid publishedAt.`);
  for (const older of list.slice(1)) {
    if (!semver.test(older.version) || !newer(version, older.version)) errors.push(`Version ${version} must be higher than ${older.version}.`);
  }
  return errors;
}

export function checkMigrations(root) {
  const errors = [];
  const runner = path.join(root, "scripts/migrations/run.js");
  if (!existsSync(runner) || !statSync(runner).isFile()) {
    errors.push("Database migration runner is missing: scripts/migrations/run.js");
  } else {
    const text = readFileSync(runner, "utf8");
    for (const marker of ["check", "migrations", "MONGODB_URI"]) {
      if (!text.includes(marker)) errors.push(`Migration runner no longer contains ${JSON.stringify(marker)}.`);
    }
  }
  const folder = path.join(root, "migrations");
  if (!existsSync(folder) || !statSync(folder).isDirectory()) {
    errors.push("Signed database migrations folder is missing: migrations/");
    return errors;
  }
  const entries = readdirSync(folder, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      errors.push(`Unsupported migration directory: migrations/${entry.name}. Migrations must be flat files supported by scripts/migrations/run.js.`);
    } else if (entry.name !== "run.js" && !/\.(cjs|js)$/.test(entry.name)) {
      errors.push(`Unsupported migration file: migrations/${entry.name}. Use .cjs or .js so the installed migration runner can execute it.`);
    }
  }
  const files = entries.filter((entry) => entry.isFile()).map((entry) => entry.name)
    .filter((name) => /\.(cjs|js)$/.test(name) && name !== "run.js");
  if (!files.length) errors.push("The signed release has no database migration files.");
  for (const name of files) {
    const base = name.replace(/\.(cjs|js)$/, "");
    if (!/^\d{8}_\d{3}_[a-z0-9_-]+$/.test(base)) {
      errors.push(`Migration ${name} must use YYYYMMDD_NNN_lowercase-name.{cjs,js}.`);
      continue;
    }
    const text = readFileSync(path.join(folder, name), "utf8");
    const declared = text.match(/\bid\s*:\s*["']([^"']+)["']/)?.[1];
    if (declared !== base) errors.push(`Migration ${name} must export id "${base}" (found ${declared ?? "none"}).`);
    if (!/\basync\s+up\s*\(/.test(text) && !/\bup\s*:\s*async\b/.test(text)) {
      errors.push(`Migration ${name} must export an up(db) function.`);
    }
  }
  return errors;
}

export function verifySource({ root, version, registry = loadRegistry() }) {
  const errors = [];
  if (!semver.test(version)) errors.push(`Version "${version}" is not MAJOR.MINOR.PATCH.`);
  for (const { file, mustContain } of registry.sourceMarkers ?? []) {
    const full = path.join(root, file);
    if (!existsSync(full)) { errors.push(`Source file missing: ${file}`); continue; }
    const text = readFileSync(full, "utf8");
    for (const marker of mustContain) if (!text.includes(marker)) errors.push(`${file} no longer contains ${JSON.stringify(marker)}.`);
  }
  errors.push(...checkMigrations(root));
  errors.push(...checkReleaseNotes(path.join(root, "src/backend/data/releases.json"), version));
  return errors;
}

export function verifyPackage({ dir, version, registry = loadRegistry() }) {
  const errors = [];
  const at = (...p) => path.join(dir, ...p);
  const build = at(".next-production");
  const idFile = path.join(build, "BUILD_ID");
  if (!existsSync(idFile)) errors.push(".next-production/BUILD_ID is missing.");
  else {
    const id = readFileSync(idFile, "utf8").trim();
    if (!id) errors.push("BUILD_ID is empty.");
    else if (!existsSync(path.join(build, "static", id, "_buildManifest.js"))) {
      errors.push(`Static assets do not match build ${id}: .next-production/static/${id}/_buildManifest.js is missing (the login page would never finish loading).`);
    }
  }
  if (!hasFiles(path.join(build, "static"), ".js")) errors.push("No static JavaScript in .next-production/static.");
  if (!hasFiles(path.join(build, "static"), ".css")) errors.push("No static CSS in .next-production/static.");
  for (const file of registry.files ?? []) if (!existsSync(at(file)) || !statSync(at(file)).isFile()) errors.push(`Required file missing: ${file}`);
  for (const route of registry.routes ?? []) if (!existsSync(path.join(build, "server/app", route, "route.js"))) errors.push(`Required API route missing: /${route}`);
  for (const page of registry.pages ?? []) if (!existsSync(path.join(build, "server/app", page, "page.js"))) errors.push(`Required page missing: /${page.replace(/\([^)]*\)\//g, "")}`);
  for (const name of registry.forbidden ?? []) {
    if (existsSync(at(name))) errors.push(`Forbidden item must not ship: ${name}`);
  }
  for (const entry of readdirSync(dir)) if (/^\.env/.test(entry)) errors.push(`Environment file must not ship: ${entry}`);
  errors.push(...checkMigrations(dir));
  errors.push(...checkReleaseNotes(at("src/backend/data/releases.json"), version));
  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), []));
  if (!args.version || (!args.package && !args.source)) {
    console.error("Usage: verify-package.mjs --version X.Y.Z (--package <dir> | --source <dir>) [--registry file]");
    process.exit(2);
  }
  const registry = args.registry ? loadRegistry(args.registry) : loadRegistry();
  const errors = args.package
    ? verifyPackage({ dir: path.resolve(args.package), version: args.version, registry })
    : verifySource({ root: path.resolve(args.source), version: args.version, registry });
  if (errors.length) { console.error(`RELEASE GATE FAILED (${errors.length}):`); for (const e of errors) console.error(" - " + e); process.exit(1); }
  console.log(`Release gate passed for ${args.version} (${args.package ? "package" : "source"}).`);
}

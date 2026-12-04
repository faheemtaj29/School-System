#!/usr/bin/env node
/*
 * Database migration runner shipped inside every signed app release.
 *
 * Commands:
 *   node scripts/migrations/run.js check    Validate migration files without touching MongoDB.
 *   node scripts/migrations/run.js status   Show applied and pending migrations.
 *   node scripts/migrations/run.js up       Apply pending migrations in filename order.
 *
 * Migration files live in the release root's migrations/ directory. Use .cjs
 * (or .js) files whose exported id is exactly the filename without its extension.
 * The id is what the installed app's health check compares before it accepts a
 * release, so a mismatch is treated as a broken release.
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

const MIGRATION_COLLECTION = "_migrations";
const MIGRATION_LOCK_COLLECTION = "_migration_locks";

function loadEnvLocal(rootDir) {
  const envPath = path.join(rootDir, ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    if (!line || line.trim().startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i <= 0) continue;
    const key = line.slice(0, i).trim();
    let value = line.slice(i + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

function listMigrationFiles(migrationsDir) {
  return fs
    .readdirSync(migrationsDir)
    .filter((f) => /\.(cjs|js)$/.test(f) && f !== "run.js")
    .sort();
}

function loadMigration(filePath) {
  const base = path.basename(filePath).replace(/\.(cjs|js)$/, "");
  if (!base || /[\s\\/]/.test(base)) throw new Error(`Invalid migration file name: ${path.basename(filePath)}`);
  const mod = require(filePath);
  if (!mod || typeof mod.up !== "function") {
    throw new Error(`Migration ${path.basename(filePath)} must export an up(db) function.`);
  }
  if (mod.id && mod.id !== base) {
    throw new Error(`Migration ${path.basename(filePath)} exports id "${mod.id}" but its filename is "${base}". They must match.`);
  }
  return {
    id: base,
    description: mod.description || "",
    enabled: mod.enabled !== false,
    up: mod.up,
    file: filePath,
    checksum: crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex"),
  };
}

function loadMigrations(migrationsDir) {
  const migrations = listMigrationFiles(migrationsDir).map((f) => loadMigration(path.join(migrationsDir, f)));
  const seen = new Set();
  for (const migration of migrations) {
    if (seen.has(migration.id)) throw new Error(`Duplicate migration id: ${migration.id}`);
    seen.add(migration.id);
  }
  return migrations;
}

async function ensureIndexes(db) {
  await db.collection(MIGRATION_COLLECTION).createIndex({ id: 1 }, { unique: true });
  await db.collection(MIGRATION_COLLECTION).createIndex({ appliedAt: 1 });
  await db.collection(MIGRATION_LOCK_COLLECTION).createIndex({ expiresAt: 1 });
}

async function acquireMigrationLock(db) {
  const locks = db.collection(MIGRATION_LOCK_COLLECTION);
  const token = crypto.randomBytes(16).toString("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);
  try {
    await locks.insertOne({ _id: "global", token, acquiredAt: now, expiresAt });
    return token;
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }
  const replaced = await locks.findOneAndUpdate(
    { _id: "global", expiresAt: { $lt: now } },
    { $set: { token, acquiredAt: now, expiresAt } },
    { returnDocument: "after" }
  );
  if (!replaced) throw new Error("Another migration run is already in progress.");
  return token;
}

async function status(db, migrationEntries) {
  const applied = await db.collection(MIGRATION_COLLECTION).find({}).sort({ appliedAt: 1 }).toArray();
  const appliedIds = new Set(applied.map((m) => m.id));

  console.log("Migration status:");
  for (const m of migrationEntries) {
    const state = appliedIds.has(m.id) ? "APPLIED" : m.enabled ? "PENDING" : "STAGED";
    console.log(` - ${m.id}: ${state}${m.description ? ` (${m.description})` : ""}`);
  }

  console.log(`Applied: ${applied.length}`);
  console.log(`Pending: ${migrationEntries.filter((m) => m.enabled && !appliedIds.has(m.id)).length}`);
}

async function runUp(db, migrationEntries) {
  const token = await acquireMigrationLock(db);
  try {
    const applied = await db.collection(MIGRATION_COLLECTION).find({}).toArray();
    const appliedIds = new Set(applied.map((m) => m.id));
    const appliedById = new Map(applied.map((m) => [m.id, m]));

    // Never silently run a release against a previously applied migration with changed contents.
    for (const m of migrationEntries) {
      const previous = appliedById.get(m.id);
      if (previous?.checksum && previous.checksum !== m.checksum) {
        throw new Error(`Applied migration ${m.id} has changed; create a new migration instead.`);
      }
    }

    const pending = migrationEntries.filter((m) => m.enabled && !appliedIds.has(m.id));
    if (!pending.length) {
      console.log("No pending migrations.");
      return;
    }

    for (const m of pending) {
      console.log(`Applying ${m.id}...`);
      await m.up(db);
      await db.collection(MIGRATION_COLLECTION).insertOne({
        id: m.id,
        description: m.description,
        checksum: m.checksum,
        release: process.env.SCHOOL_RELEASE_VERSION || null,
        appliedAt: new Date(),
      });
      console.log(`Applied ${m.id}`);
    }

    console.log(`Done. Applied ${pending.length} migration(s).`);
  } finally {
    await db.collection(MIGRATION_LOCK_COLLECTION).deleteOne({ _id: "global", token }).catch(() => {});
  }
}

async function main() {
  const root = path.resolve(__dirname, "..", "..");
  const migrationsDir = path.resolve(process.env.SCHOOL_MIGRATIONS_DIR || path.join(root, "migrations"));
  loadEnvLocal(root);

  if (!fs.existsSync(migrationsDir)) throw new Error(`Missing migrations directory: ${migrationsDir}`);
  const migrations = loadMigrations(migrationsDir);
  const cmd = (process.argv[2] || "status").toLowerCase();
  if (cmd === "check") {
    console.log(`Migration check passed for ${migrations.length} file(s).`);
    return;
  }
  if (!["up", "status"].includes(cmd)) {
    throw new Error("Usage: node scripts/migrations/run.js [check|up|status]");
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Missing MONGODB_URI. Set it in .env.local or environment.");

  await mongoose.connect(uri, { bufferCommands: false, serverSelectionTimeoutMS: 15000 });
  const db = mongoose.connection.db;
  await ensureIndexes(db);

  if (cmd === "status") {
    await status(db, migrations);
  } else {
    await runUp(db, migrations);
  }

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err.message || err);
  try {
    await mongoose.disconnect();
  } catch {
    // ignore disconnect errors during failure cleanup
  }
  process.exit(1);
});

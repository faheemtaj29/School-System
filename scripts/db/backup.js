#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/*
 * Non-destructive MongoDB backup script.
 * Creates NDJSON snapshots for every collection in the active database.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const mongoose = require("mongoose");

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

function parseDbName(uri) {
  const match = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]+)/i);
  return match ? match[1] : "database";
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

async function backupCollection(db, colName, outDir) {
  const filePath = path.join(outDir, `${colName}.ndjson`);
  const stream = fs.createWriteStream(filePath, { encoding: "utf8" });
  const cursor = db.collection(colName).find({});
  let count = 0;

  try {
    for await (const doc of cursor) {
      stream.write(`${JSON.stringify(doc)}\n`);
      count += 1;
    }
  } finally {
    await new Promise((resolve, reject) => {
      stream.once("error", reject);
      stream.once("finish", resolve);
      stream.end();
    });
  }

  return { colName, count, filePath };
}

function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  const fd = fs.openSync(filePath, "r");
  const buffer = Buffer.alloc(1024 * 1024);
  try {
    let read;
    while ((read = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) hash.update(buffer.subarray(0, read));
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest("hex");
}

/** AES-256-GCM: the raw NDJSON is removed only after its encrypted copy is complete. */
function encryptFile(filePath, rawKey) {
  const key = crypto.createHash("sha256").update(rawKey).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encryptedPath = `${filePath}.enc`;
  const source = fs.readFileSync(filePath);
  const body = Buffer.concat([cipher.update(source), cipher.final()]);
  fs.writeFileSync(encryptedPath, body, { mode: 0o600 });
  const tag = cipher.getAuthTag();
  fs.unlinkSync(filePath);
  return { filePath: encryptedPath, iv: iv.toString("base64"), tag: tag.toString("base64") };
}

function copyDirectory(source, destination) {
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) copyDirectory(from, to);
    else if (entry.isFile()) fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL);
  }
}

async function main() {
  const root = path.resolve(__dirname, "..", "..");
  loadEnvLocal(root);

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Missing MONGODB_URI. Set it in .env.local or environment.");
  }

  const dbName = parseDbName(uri);
  const localRoot = process.env.BACKUP_DIR || path.join(root, "backups");
  const outRoot = path.join(localRoot, `${dbName}-${stamp()}`);
  const outCols = path.join(outRoot, "collections");
  fs.mkdirSync(outCols, { recursive: true });

  await mongoose.connect(uri, { bufferCommands: false });
  const db = mongoose.connection.db;
  const colInfos = await db.listCollections().toArray();

  const summary = {
    dbName,
    uriMasked: uri.replace(/(mongodb(?:\+srv)?:\/\/)([^/@]+)@/, "$1***@"),
    createdAt: new Date().toISOString(),
    collectionCount: colInfos.length,
    encrypted: Boolean(process.env.BACKUP_ENCRYPTION_KEY),
    collections: [],
  };

  for (const info of colInfos) {
    const name = info.name;
    const result = await backupCollection(db, name, outCols);
    const hash = sha256File(result.filePath);
    const record = {
      name: result.colName,
      documentCount: result.count,
      file: path.relative(outRoot, result.filePath).replace(/\\/g, "/"),
      sha256: hash,
    };
    if (process.env.BACKUP_ENCRYPTION_KEY) {
      const encrypted = encryptFile(result.filePath, process.env.BACKUP_ENCRYPTION_KEY);
      record.file = path.relative(outRoot, encrypted.filePath).replace(/\\/g, "/");
      record.iv = encrypted.iv;
      record.tag = encrypted.tag;
    }
    summary.collections.push(record);
    console.log(`Backed up ${result.colName}: ${result.count} documents`);
  }

  const summaryPath = path.join(outRoot, "summary.json");
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));

  const mirror = process.env.BACKUP_MIRROR_DIR;
  if (mirror) {
    const mirrorTarget = path.join(path.resolve(mirror), path.basename(outRoot));
    copyDirectory(outRoot, mirrorTarget);
    console.log(`Mirror: ${mirrorTarget}`);
  }

  await mongoose.disconnect();

  console.log("Backup complete");
  console.log(`Output: ${outRoot}`);
  console.log("Verify it with: npm run backup:verify -- <backup-folder>");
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

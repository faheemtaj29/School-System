#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Non-destructive backup integrity verification.
 * Checks the manifest, hashes, NDJSON syntax and document counts. It never connects to MongoDB.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function hash(data) {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function safeFile(root, relative) {
  const file = path.resolve(root, relative);
  if (!file.startsWith(`${path.resolve(root)}${path.sep}`)) throw new Error(`Unsafe backup path: ${relative}`);
  return file;
}

function decrypt(buffer, item) {
  const secret = process.env.BACKUP_ENCRYPTION_KEY;
  if (!secret) throw new Error("This backup is encrypted. Set BACKUP_ENCRYPTION_KEY before verification.");
  if (!item.iv || !item.tag) throw new Error(`Missing encryption data for ${item.name}`);
  const key = crypto.createHash("sha256").update(secret).digest();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(item.iv, "base64"));
  decipher.setAuthTag(Buffer.from(item.tag, "base64"));
  return Buffer.concat([decipher.update(buffer), decipher.final()]);
}

function countNdjson(text, name) {
  const rows = text.split(/\r?\n/).filter(Boolean);
  for (let i = 0; i < rows.length; i += 1) {
    try { JSON.parse(rows[i]); } catch { throw new Error(`${name}: invalid JSON at row ${i + 1}`); }
  }
  return rows.length;
}

function main() {
  const target = process.argv[2];
  if (!target) throw new Error("Usage: npm run backup:verify -- <backup-folder>");
  const root = path.resolve(target);
  const manifestPath = path.join(root, "summary.json");
  if (!fs.existsSync(manifestPath)) throw new Error(`summary.json not found in ${root}`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (!Array.isArray(manifest.collections)) throw new Error("Invalid backup manifest");

  let rows = 0;
  for (const item of manifest.collections) {
    const file = safeFile(root, item.file);
    if (!fs.existsSync(file)) throw new Error(`${item.name}: file is missing`);
    let data = fs.readFileSync(file);
    if (manifest.encrypted) data = decrypt(data, item);
    if (item.sha256 && hash(data) !== item.sha256) throw new Error(`${item.name}: checksum mismatch`);
    const count = countNdjson(data.toString("utf8"), item.name);
    if (count !== item.documentCount) throw new Error(`${item.name}: expected ${item.documentCount} records, found ${count}`);
    rows += count;
    console.log(`OK ${item.name}: ${count} documents`);
  }
  console.log(`Backup verified: ${manifest.collections.length} collections, ${rows} documents.`);
}

try { main(); } catch (error) { console.error(error.message || error); process.exit(1); }

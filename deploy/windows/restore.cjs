const fs = require('node:fs/promises');
const { createReadStream } = require('node:fs');
const { createHash, randomUUID } = require('node:crypto');
const path = require('node:path');
const { MongoClient, BSON } = require('mongoose').mongo;

async function* documents(file) {
  const handle = await fs.open(file, 'r');
  try {
    const size = (await handle.stat()).size;
    const header = Buffer.alloc(4);
    for (let offset = 0; offset < size;) {
      const head = await handle.read(header, 0, 4, offset);
      const length = header.readInt32LE();
      if (head.bytesRead !== 4 || length < 5 || length > 16 * 1024 * 1024 || offset + length > size) {
        throw new Error('Invalid BSON document size');
      }
      const bytes = Buffer.alloc(length);
      if ((await handle.read(bytes, 0, length, offset)).bytesRead !== length) throw new Error('Truncated BSON document');
      yield BSON.deserialize(bytes, { promoteValues: false });
      offset += length;
    }
  } finally { await handle.close(); }
}

async function verifyFile(file, entry) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  if (hash.digest('hex') !== entry.sha256) throw new Error('Snapshot checksum mismatch');
  let count = 0;
  for await (const doc of documents(file)) {
    if (!Object.hasOwn(doc, '_id')) throw new Error('Snapshot document is missing its ID');
    count++;
  }
  if (count !== entry.count) throw new Error('Snapshot document count mismatch');
}

async function run(folder, mode) {
  if (!folder || !['--verify', '--restore-new'].includes(mode)) {
    throw new Error('Usage: restore.cjs <snapshot-folder> --verify|--restore-new');
  }
  const manifest = BSON.EJSON.parse(await fs.readFile(path.join(folder, 'snapshot.json'), 'utf8'));
  const entries = manifest.collections;
  if (!Array.isArray(entries)) throw new Error('Snapshot manifest is malformed');
  const names = new Set();
  for (const entry of entries) {
    if (typeof entry.name !== 'string' || !entry.name || entry.name.startsWith('system.') || names.has(entry.name)) {
      throw new Error('Invalid snapshot collection name');
    }
    names.add(entry.name);
    if (entry.type === 'collection') {
      if (typeof entry.file !== 'string' || !/^\d+\.bson$/.test(entry.file)) throw new Error('Invalid snapshot filename');
      await verifyFile(path.join(folder, entry.file), entry);
    } else if (entry.type !== 'view') throw new Error('Unsupported snapshot entry');
  }
  console.log('Snapshot checks passed for ' + entries.length + ' entries.');
  if (mode === '--verify') return;
  const uri = process.env.MONGODB_URI;
  if (!uri?.startsWith('mongodb://127.0.0.1:27017/')) throw new Error('Expected loopback MongoDB');
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  const database = 'seek_restore_' + randomUUID().replaceAll('-', '');
  try {
    const db = client.db(database);
    console.log('Restoring into new database ' + database);
    for (const entry of entries.filter(item => item.type === 'collection')) {
      const collection = await db.createCollection(entry.name, entry.options);
      for await (const doc of documents(path.join(folder, entry.file))) await collection.insertOne(doc);
      for (const raw of entry.indexes.filter(item => item.name !== '_id_')) {
        const index = { ...raw };
        // Mongo backup dumps include `v`/`ns` metadata that createIndexes does not accept.
        delete index.v;
        delete index.ns;
        await collection.createIndexes([index]);
      }
      if (await collection.countDocuments() !== entry.count) throw new Error('Restored collection count mismatch');
    }
    for (const entry of entries.filter(item => item.type === 'view')) await db.createCollection(entry.name, entry.options);
    console.log('Restore completed. The server remains on its existing database.');
  } finally { await client.close(); }
}

run(process.argv[2], process.argv[3]).catch(error => {
  console.error('Snapshot operation failed:', error.name);
  process.exitCode = 1;
});

const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { MongoClient, BSON } = require('mongoose').mongo;
async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri?.startsWith('mongodb://127.0.0.1:27017/')) throw new Error('Expected loopback MongoDB');
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    const db = client.db();
    await db.command({ ping: 1 });
    if (process.argv[2] === '--ping') return;
    const folder = process.argv[2];
    const manifest = { database: db.databaseName, collections: [] };
    for (const info of await db.listCollections().toArray()) {
      if (info.name.startsWith('system.')) continue;
      const entry = { name: info.name, type: info.type, options: info.options };
      if (info.type === 'collection') {
        const collection = db.collection(info.name);
        entry.indexes = await collection.indexes();
        entry.file = manifest.collections.length + '.bson';
        entry.count = 0;
        const file = await fs.open(path.join(folder, entry.file), 'wx');
        const hash = createHash('sha256');
        try {
          for await (const doc of collection.find({}, { raw: true })) {
            if (!Buffer.isBuffer(doc)) throw new Error('Expected raw BSON');
            await file.writeFile(doc);
            hash.update(doc);
            entry.count++;
          }
          await file.sync();
        } finally { await file.close(); }
        if (entry.count !== await collection.countDocuments()) throw new Error('Collection changed during backup');
        entry.sha256 = hash.digest('hex');
        const check = createHash('sha256');
        for await (const chunk of require('node:fs').createReadStream(path.join(folder, entry.file))) check.update(chunk);
        if (check.digest('hex') !== entry.sha256) throw new Error('Backup checksum mismatch');
      } else if (info.type !== 'view') throw new Error('Unsupported backup collection type');
      manifest.collections.push(entry);
    }
    await fs.writeFile(path.join(folder, 'snapshot.json'), BSON.EJSON.stringify(manifest), { flag: 'wx' });
  } finally { await client.close(); }
}
main().catch(error => { console.error('Local MongoDB snapshot failed:', error.name); process.exitCode = 1; });

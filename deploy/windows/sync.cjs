const { createHash } = require('node:crypto');
const { MongoClient, BSON } = require('mongoose').mongo;

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(
    Object.keys(value).sort().map(key => [key, canonical(value[key])])
  );
  return value;
}
function revision(doc) {
  if (doc === null) return null;
  return createHash('sha256').update(JSON.stringify(canonical(BSON.EJSON.serialize(doc, { relaxed: false })))).digest('hex');
}
function direction(local, remote, common) {
  if (local === remote) return 'equal';
  if (local === common) return 'pull';
  if (remote === common) return 'push';
  return 'conflict';
}
async function apply(client, db, name, id, expected, replacement) {
  const session = client.startSession();
  try {
    await session.withTransaction(async () => {
      const collection = db.collection(name);
      const current = await collection.findOne({ _id: id }, { session, promoteValues: false });
      if (revision(current) !== expected) throw new Error('Target changed during sync');
      if (replacement) await collection.replaceOne({ _id: id }, replacement, { upsert: true, session });
      else {
        // Keep the exact BSON record being deleted. If it cannot be archived,
        // the transaction aborts and the original survives.
        await db.collection('_school_sync_deleted').insertOne(
          { collection: name, deletedAt: new Date(), document: current }, { session }
        );
        await collection.deleteOne({ _id: id }, { session });
      }
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
  } finally { await session.endSession(); }
}
async function syncCollection(local, cloud, name) {
  const a = local.db().collection(name);
  const b = cloud.db().collection(name);
  const state = local.db().collection('_school_sync_state');
  const ids = new Map();
  for (const cursor of [
    a.find({}, { projection: { _id: 1 } }),
    b.find({}, { projection: { _id: 1 } }),
    state.find({ collection: name, common: { $ne: null } }, { projection: { recordId: 1 } })
  ]) {
    for await (const row of cursor) {
      const id = row.recordId ?? row._id;
      ids.set(revision({ id }), id);
    }
  }
  let conflicts = 0;
  for (const [key, id] of ids) {
    const stateId = name + ':' + key;
    const [left, right, previous] = await Promise.all([
      a.findOne({ _id: id }, { promoteValues: false }),
      b.findOne({ _id: id }, { promoteValues: false }),
      state.findOne({ _id: stateId })
    ]);
    const l = revision(left);
    const r = revision(right);
    const action = direction(l, r, previous?.common ?? null);
    if (action === 'conflict') {
      conflicts++;
      await state.updateOne({ _id: stateId }, {
        $setOnInsert: { collection: name, recordId: id, common: null },
        $set: { conflict: { local: l, remote: r }, checkedAt: new Date() }
      }, { upsert: true });
      continue;
    }
    if (action === 'push') await apply(cloud, cloud.db(), name, id, r, left);
    if (action === 'pull') await apply(local, local.db(), name, id, l, right);
    await state.updateOne({ _id: stateId }, {
      $set: { collection: name, recordId: id, common: action === 'pull' ? r : l },
      $unset: { conflict: '' }
    }, { upsert: true, writeConcern: { w: 'majority' } });
  }
  return { collection: name, checked: ids.size, conflicts };
}
async function main() {
  const online = process.env.SCHOOL_CLOUD_MONGODB_URI;
  if (!online) return;
  if (!online.startsWith('mongodb+srv://')) throw new Error('Cloud URI must use mongodb+srv');
  const cloudLocation = new URL(online);
  if (cloudLocation.pathname.length <= 1) throw new Error('Select a dedicated cloud database explicitly');
  const names = [...new Set((process.env.SCHOOL_SYNC_COLLECTIONS || '').split(',').map(s => s.trim()).filter(Boolean))];
  // Financial and workflow changes span multiple documents and need their own
  // transaction protocol. Start with one independent record collection.
  if (!names.length || names.some(name => name !== 'notices')) throw new Error('Only notices are supported by this sync pilot');
  const uri = process.env.MONGODB_URI;
  if (!uri?.startsWith('mongodb://127.0.0.1:27017/')) throw new Error('Expected loopback MongoDB');
  const options = { serverSelectionTimeoutMS: 5000, readConcern: { level: 'majority' }, tlsAllowInvalidCertificates: false };
  const local = new MongoClient(uri, options);
  const cloud = new MongoClient(online, { ...options, tls: true, tlsInsecure: false, tlsAllowInvalidHostnames: false });
  try {
    for (const client of [local, cloud]) {
      const hello = await client.db().command({ hello: 1 });
      if (!hello.setName && hello.msg !== 'isdbgrid') throw new Error('Sync requires MongoDB transaction support');
    }
    const peer = cloudLocation.hostname + cloudLocation.pathname;
    const config = local.db().collection('_school_sync_config');
    await config.updateOne({ _id: 'peer' }, { $setOnInsert: { peer } }, { upsert: true });
    if ((await config.findOne({ _id: 'peer' })).peer !== peer) throw new Error('Configured peer changed');
    for (const name of names) console.log(JSON.stringify(await syncCollection(local, cloud, name)));
  } finally { await Promise.allSettled([local.close(), cloud.close()]); }
}
module.exports = { revision, direction, syncCollection };
if (require.main === module) main().catch(error => {
  console.error('Sync failed. The next scheduled run will retry.', error.name);
  process.exitCode = 1;
});

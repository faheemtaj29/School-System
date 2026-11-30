const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { generateKeyPairSync } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { direction, revision } = require('./sync.cjs');

test('snapshot verification works offline and rejects modified BSON', () => {
  const { BSON } = require('mongoose').mongo;
  const { createHash } = require('node:crypto');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'school-snapshot-test-'));
  const manifest = path.join(folder, 'snapshot.json');
  const file = path.join(folder, '0.bson');
  const data = BSON.serialize({ _id: 'sample', value: BSON.Long.fromString('9223372036854775807') });
  try {
    fs.writeFileSync(file, data);
    fs.writeFileSync(manifest, JSON.stringify({ collections: [{
      name: 'test', type: 'collection', file: '0.bson', count: 1,
      sha256: createHash('sha256').update(data).digest('hex'),
    }] }));
    const verify = () => spawnSync(process.execPath, [path.join(__dirname, 'restore.cjs'), folder, '--verify']).status;
    assert.equal(verify(), 0);
    fs.appendFileSync(file, Buffer.from([0]));
    assert.equal(verify(), 1);
  } finally {
    for (const target of [file, manifest]) if (fs.existsSync(target)) fs.unlinkSync(target);
    fs.rmdirSync(folder);
  }
});

test('signed package verifies and tampered package is rejected', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'school-signature-test-'));
  const [zip, priv, pub] = ['update.zip', 'private.pem', 'public.pem'].map(name => path.join(folder, name));
  const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  try {
    fs.writeFileSync(zip, Buffer.from('test artifact'));
    fs.writeFileSync(priv, pair.privateKey.export({ type: 'pkcs8', format: 'pem' }));
    fs.writeFileSync(pub, pair.publicKey.export({ type: 'spki', format: 'pem' }));
    const run = (mode, key) => spawnSync(process.execPath, [path.join(__dirname, 'package.cjs'), mode, zip, key]).status;
    assert.equal(run('sign', priv), 0);
    assert.equal(run('verify', pub), 0);
    fs.appendFileSync(zip, 'tampered');
    assert.equal(run('verify', pub), 1);
  } finally {
    for (const file of [zip, zip + '.sig', priv, pub]) if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(folder);
  }
});

test('sync detects independent edits and delete versus edit conflicts', () => {
  assert.equal(direction('L', 'base', 'base'), 'push');
  assert.equal(direction('base', 'R', 'base'), 'pull');
  assert.equal(direction('L', 'R', 'base'), 'conflict');
  assert.equal(direction(null, 'R', 'base'), 'conflict');
  assert.equal(direction(null, 'base', 'base'), 'push');
  assert.equal(direction(null, null, 'base'), 'equal');
  assert.equal(revision({ title: 'a', active: true }), revision({ active: true, title: 'a' }));
});

test('GitHub downloader selects a newer stable release and downloads both assets', async () => {
  const { download } = require('./download.cjs');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'school-download-test-'));
  const responses = [];
  const files = ['school-update.zip', 'school-update.zip.sig'];
  const fakeFetch = async (url, options) => {
    responses.push(options.headers.Accept);
    if (url.endsWith('/latest')) return Response.json({
      tag_name: 'v1.2.1', assets: files.map((name, i) => ({ name, id: i + 1 }))
    });
    return new Response(url.endsWith('/1') ? 'zip' : 'signature');
  };
  try {
    await download(folder, '1.2.0', fakeFetch);
    assert.deepEqual(responses, ['application/vnd.github+json', 'application/octet-stream', 'application/octet-stream']);
    assert.equal(fs.readFileSync(path.join(folder, files[1]), 'utf8'), 'signature');
    responses.length = 0;
    await download(folder, '1.2.1', fakeFetch);
    assert.equal(responses.length, 1);
  } finally {
    for (const name of files) if (fs.existsSync(path.join(folder, name))) fs.unlinkSync(path.join(folder, name));
    fs.rmdirSync(folder);
  }
});

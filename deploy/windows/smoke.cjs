const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const { createServer } = require('node:net');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

async function findFreePort() {
  const probe = createServer();
  const listening = once(probe, 'listening');
  probe.listen(0, '127.0.0.1');
  await listening;
  const { port } = probe.address();
  await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
  return port;
}

async function smoke(directory) {
  const cwd = path.resolve(directory);
  const port = await findFreePort();
  const child = spawn(process.execPath, ['server.js'], {
    cwd,
    stdio: 'inherit',
    env: {
      ...process.env, HOSTNAME: '127.0.0.1', PORT: String(port),
      MONGODB_URI: 'mongodb://127.0.0.1:1/school_build_smoke?serverSelectionTimeoutMS=500',
      JWT_SECRET: randomBytes(48).toString('hex'),
    },
  });
  try {
    await once(child, 'spawn');
    for (let attempt = 0; attempt < 25; attempt++) {
      await delay(400);
      if (child.exitCode !== null) throw new Error('Packaged server exited early');
      const result = await fetch('http://127.0.0.1:' + port + '/manifest.webmanifest', {
        signal: AbortSignal.timeout(1200),
      }).catch(() => null);
      if (result?.ok && typeof (await result.json()).name === 'string') {
        await delay(250);
        if (child.exitCode !== null) throw new Error('Packaged server did not stay running');
        console.log('Packaged server served its local web manifest.');
        return;
      }
    }
    throw new Error('Packaged server did not serve its local web manifest');
  } finally { if (child.exitCode === null) child.kill(); }
}
smoke(process.argv[2]).catch(error => { console.error(error.message); process.exitCode = 1; });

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
        const login = await fetch('http://127.0.0.1:' + port + '/login', {
          signal: AbortSignal.timeout(5000),
        });
        if (!login.ok) throw new Error('Login page failed: HTTP ' + login.status);
        const html = await login.text();
        const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)]
          .map(match => match[1]).filter(src => src.startsWith('/_next/static/'));
        if (!scripts.length) throw new Error('Login page does not reference any Next.js browser scripts');
        const stylesheets = [...html.matchAll(/<link\b[^>]*\bhref=["'](\/_next\/static\/[^"']+\.css)["']/gi)]
          .map(match => match[1]);
        for (const url of new Set([...scripts, ...stylesheets])) {
          const asset = await fetch(new URL(url, 'http://127.0.0.1:' + port), {
            signal: AbortSignal.timeout(5000),
          });
          if (!asset.ok) throw new Error(`Login asset ${url} failed: HTTP ${asset.status}`);
          const contentType = asset.headers.get('content-type') || '';
          const expectedType = url.endsWith('.css') ? /text\/css/i : /javascript/i;
          if (!expectedType.test(contentType)) throw new Error(`Login asset ${url} returned ${contentType}`);
          await asset.arrayBuffer();
        }
        if (process.env.SCHOOL_SMOKE_BROWSER) {
          const { launch } = require('puppeteer-core');
          const browser = await launch({ executablePath: process.env.SCHOOL_SMOKE_BROWSER });
          try {
            const page = await browser.newPage();
            await page.goto('http://127.0.0.1:' + port + '/login', { timeout: 15000 });
            await page.waitForSelector('form input[type="password"]', { visible: true, timeout: 15000 });
            console.log('The login form rendered in the browser.');
          } finally {
            await browser.close();
          }
        }
        await delay(250);
        if (child.exitCode !== null) throw new Error('Packaged server did not stay running');
        console.log('Packaged server served its manifest, login page and referenced JavaScript and CSS.');
        return;
      }
    }
    throw new Error('Packaged server did not serve its local web manifest');
  } finally { if (child.exitCode === null) child.kill(); }
}
smoke(process.argv[2]).catch(error => { console.error(error.message); process.exitCode = 1; });

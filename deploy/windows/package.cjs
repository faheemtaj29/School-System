const fs = require('node:fs');
const crypto = require('node:crypto');
const [mode, zip, keyPath] = process.argv.slice(2);
if (!['sign', 'verify'].includes(mode) || !zip || !keyPath) process.exit(2);
(async () => {
  const operation = mode === 'sign' ? crypto.createSign('RSA-SHA256') : crypto.createVerify('RSA-SHA256');
  for await (const chunk of fs.createReadStream(zip)) operation.update(chunk);
  operation.end();
  const key = fs.readFileSync(keyPath);
  if (mode === 'sign') fs.writeFileSync(zip + '.sig', operation.sign(key), { flag: 'wx' });
  else if (!operation.verify(key, fs.readFileSync(zip + '.sig'))) throw new Error('Invalid package signature');
})().catch(() => { console.error('Package signature operation failed'); process.exitCode = 1; });

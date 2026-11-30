const fs = require('node:fs/promises');
const path = require('node:path');
const { createWriteStream } = require('node:fs');
const { pipeline } = require('node:stream/promises');
const { Readable } = require('node:stream');
const api = 'https://api.github.com/repos/faheemtaj29/School-System/releases';
const headers = { 'User-Agent': 'SeekSchoolServer' };
if (process.env.SCHOOL_GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.SCHOOL_GITHUB_TOKEN;
const [folder, current] = process.argv.slice(2);
const zip = 'school-update.zip';
const newer = (a, b) => {
  const old = b.split('.').map(BigInt);
  const next = a.split('.').map(BigInt);
  const index = next.findIndex((n, i) => n !== old[i]);
  return index !== -1 && next[index] > old[index];
};
async function request(fetcher, url, accept) {
  const response = await fetcher(url, { headers: { ...headers, Accept: accept }, signal: AbortSignal.timeout(180000) });
  if (!response.ok) throw new Error('GitHub HTTP ' + response.status);
  return response;
}
async function download(folder, current, fetcher = fetch) {
  const release = await (await request(fetcher, api + '/latest', 'application/vnd.github+json')).json();
  const version = /^v(\d+\.\d+\.\d+)$/.exec(release.tag_name)?.[1];
  if (!version || release.draft || release.prerelease || !newer(version, current)) return;
  await fs.mkdir(folder, { recursive: true });
  for (const name of [zip, zip + '.sig']) {
    const asset = release.assets.find(item => item.name === name);
    if (!asset || !Number.isSafeInteger(asset.id)) throw new Error('Missing release asset: ' + name);
    const result = await request(fetcher, api + '/assets/' + asset.id, 'application/octet-stream');
    await pipeline(Readable.fromWeb(result.body), createWriteStream(path.join(folder, name), { flags: 'wx' }));
  }
}
module.exports = { download };
if (require.main === module) download(folder, current).catch(error => {
  console.error('GitHub download failed:', error.message);
  process.exitCode = 1;
});

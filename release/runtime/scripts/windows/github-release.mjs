import { createWriteStream, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { setTimeout as delay } from "node:timers/promises";

// Downloads the signed GitHub release assets for the Windows updater.
//   latest
//   metadata <folder> <release>
//   package  <folder> <release> <bytes> [progressFile]
// When progressFile is given the package download writes {downloaded,total} JSON,
// which the admin Settings page shows as the downloading bar.
const repository = "faheemtaj29/School-System";
const allowed = new Set(["api.github.com", "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"]);
const version = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;

async function download(url, signal, allowMissing = false, fetcher = fetch) {
  for (let count = 0; count < 5; count++) {
    if (url.protocol !== "https:" || !allowed.has(url.host) || url.username || url.password) {
      throw new Error("Unexpected GitHub download host.");
    }
    const response = await fetcher(url, {
      redirect: "manual", signal, headers: { "User-Agent": "Sabaq-School-Server", Accept: "application/vnd.github+json, */*" },
    });
    if (response.ok) return response;
    if (allowMissing && response.status === 404) {
      await response.body?.cancel();
      return null;
    }
    // GitHub's unauthenticated API is limited per public IP. Resolve the latest
    // published tag through GitHub's normal release page when that API is throttled.
    if ([403, 429].includes(response.status) && url.host === "api.github.com" && url.pathname.endsWith("/releases/latest")) {
      await response.body?.cancel();
      url = new URL(`https://github.com/${repository}/releases/latest`);
      continue;
    }
    if (![301, 302, 303, 307, 308].includes(response.status) || !response.headers.get("location")) {
      throw new Error(`GitHub returned HTTP ${response.status}.`);
    }
    await response.body?.cancel();
    url = new URL(response.headers.get("location"), url);
  }
  throw new Error("Too many GitHub redirects.");
}

function validVersion(tag) {
  return typeof tag === "string" && tag.startsWith("v") && version.test(tag.slice(1)) ? tag.slice(1) : "";
}

async function latestRelease(fetcher = fetch) {
  const response = await download(new URL(`https://api.github.com/repos/${repository}/releases/latest`), AbortSignal.timeout(20_000), true, fetcher);
  if (!response) return "";

  // A 403/429 API response is resolved through /releases/latest, which redirects
  // to the stable release's versioned tag page. Its final URL is the release tag.
  const pageTag = new URL(response.url).pathname.match(/^\/faheemtaj29\/School-System\/releases\/tag\/(v[^/]+)$/i)?.[1];
  if (pageTag) {
    const pageVersion = validVersion(pageTag);
    if (!pageVersion) throw new Error("GitHub latest release page does not use a stable vMAJOR.MINOR.PATCH tag.");
    return pageVersion;
  }

  const chunks = [];
  await pipeline(Readable.fromWeb(response.body), limit(2 * 1024 * 1024), async (source) => {
    for await (const chunk of source) chunks.push(chunk);
  });
  const result = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const tag = result.tag_name;
  if (result.draft || result.prerelease || !validVersion(tag)) {
    throw new Error("Latest GitHub release does not use a stable vMAJOR.MINOR.PATCH tag.");
  }
  for (const name of ["school-update.json", "school-update.sig", "school-update.zip"]) {
    if (!result.assets?.some((asset) => asset.name === name)) throw new Error(`GitHub release is missing ${name}.`);
  }
  return tag.slice(1);
}

function limit(maximum) {
  let size = 0;
  return new Transform({
    transform(chunk, _encoding, callback) {
      size += chunk.length;
      if (size > maximum) callback(new Error("GitHub response exceeded its expected size."));
      else callback(null, chunk);
    },
  });
}

function progressReporter(file, total) {
  if (!file) return null;
  let last = 0;
  const write = (downloaded) => {
    const now = Date.now();
    if (downloaded < total && now - last < 250) return;
    last = now;
    try {
      writeFileSync(file, JSON.stringify({ downloaded, total, at: now }));
    } catch {
      // A progress bar must never abort a verified download.
    }
  };
  write(0);
  return write;
}

async function saveAsset(folder, release, name, maximum, timeout, progressFile, fetcher = fetch) {
  if (!version.test(release)) throw new Error("Invalid GitHub release version.");
  const url = new URL(`https://github.com/${repository}/releases/download/v${release}/${name}`);
  const destination = path.join(folder, name);
  for (let attempt = 1; attempt <= 3; attempt++) {
    const report = progressReporter(progressFile, maximum);
    let received = 0;
    let created = false;
    try {
      const response = await download(url, AbortSignal.timeout(timeout), false, fetcher);
      const counter = new Transform({
        transform(chunk, _encoding, callback) {
          received += chunk.length;
          report?.(received);
          callback(null, chunk);
        },
      });
      const output = createWriteStream(destination, { flags: "wx" });
      output.once("open", () => { created = true; });
      await pipeline(Readable.fromWeb(response.body), limit(maximum), counter, output);
      if (name === "school-update.zip" && received !== maximum) {
        throw new Error(`Incomplete GitHub package: received ${received} of ${maximum} bytes.`);
      }
      report?.(received);
      return;
    } catch (error) {
      // Remove only a partial file created by this attempt. Never remove a
      // pre-existing asset when the exclusive open fails.
      if (created) await rm(destination, { force: true });
      if (progressFile) report?.(0);
      const message = error instanceof Error ? error.message : String(error);
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
      const permanent = code === "EEXIST" || /Unexpected GitHub download host|Invalid GitHub release|GitHub returned HTTP (400|401|404)|exceeded its expected size/i.test(message);
      if (permanent || attempt === 3) throw error;
      await delay(attempt * 750);
    }
  }
}

const [action, folder, release, bytes, progressFile] = process.argv.slice(2);
if (action) try {
  if (action === "latest") {
    const latest = await latestRelease();
    if (latest) console.log(latest);
  } else if (action === "metadata") {
    await Promise.all([
      saveAsset(folder, release, "school-update.json", 16 * 1024, 30_000),
      saveAsset(folder, release, "school-update.sig", 1024, 30_000),
    ]);
  } else if (action === "package") {
    const maximum = Number(bytes);
    if (!Number.isSafeInteger(maximum) || maximum <= 0 || maximum > 1024 ** 3) throw new Error("Invalid package size.");
    await saveAsset(folder, release, "school-update.zip", maximum, 600_000, progressFile);
  } else {
    throw new Error("Unknown release operation.");
  }
} catch (error) {
  const detail = error instanceof Error ? error.message : String(error);
  const code = error && typeof error === "object" && "cause" in error && error.cause && typeof error.cause === "object" && "code" in error.cause
    ? String(error.cause.code)
    : "";
  console.error(code ? `${detail} (${code})` : detail);
  process.exitCode = 1;
}

export { latestRelease, saveAsset };

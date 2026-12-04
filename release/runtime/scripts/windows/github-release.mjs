import { createWriteStream, writeFileSync } from "node:fs";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

// Downloads the signed GitHub release assets for the Windows updater.
//   latest
//   metadata <folder> <release>
//   package  <folder> <release> <bytes> [progressFile]
// When progressFile is given the package download writes {downloaded,total} JSON,
// which the admin Settings page shows as the downloading bar.
const repository = "faheemtaj29/School-System";
const allowed = new Set(["api.github.com", "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"]);
const version = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;

async function download(url, signal, allowMissing = false) {
  for (let count = 0; count < 5; count++) {
    if (url.protocol !== "https:" || !allowed.has(url.host) || url.username || url.password) {
      throw new Error("Unexpected GitHub download host.");
    }
    const response = await fetch(url, {
      redirect: "manual", signal, headers: { "User-Agent": "Sabaq-School-Server", Accept: "application/vnd.github+json, */*" },
    });
    if (response.ok) return response;
    if (allowMissing && response.status === 404) {
      await response.body?.cancel();
      return null;
    }
    if (![301, 302, 303, 307, 308].includes(response.status) || !response.headers.get("location")) {
      throw new Error(`GitHub returned HTTP ${response.status}.`);
    }
    await response.body?.cancel();
    url = new URL(response.headers.get("location"), url);
  }
  throw new Error("Too many GitHub redirects.");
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

async function saveAsset(folder, release, name, maximum, timeout, progressFile) {
  if (!version.test(release)) throw new Error("Invalid GitHub release version.");
  const url = new URL(`https://github.com/${repository}/releases/download/v${release}/${name}`);
  const response = await download(url, AbortSignal.timeout(timeout));
  const report = progressReporter(progressFile, maximum);
  let received = 0;
  const counter = new Transform({
    transform(chunk, _encoding, callback) {
      received += chunk.length;
      report?.(received);
      callback(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(response.body), limit(maximum), counter, createWriteStream(path.join(folder, name), { flags: "wx" }));
  report?.(maximum);
}

const [action, folder, release, bytes, progressFile] = process.argv.slice(2);
try {
  if (action === "latest") {
    const response = await download(new URL(`https://api.github.com/repos/${repository}/releases/latest`), AbortSignal.timeout(20_000), true);
    if (!response) process.exit(0);
    const chunks = [];
    await pipeline(Readable.fromWeb(response.body), limit(2 * 1024 * 1024), async (source) => {
      for await (const chunk of source) chunks.push(chunk);
    });
    const result = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const tag = result.tag_name;
    if (result.draft || result.prerelease || typeof tag !== "string" || !tag.startsWith("v") || !version.test(tag.slice(1))) {
      throw new Error("Latest GitHub release does not use a stable vMAJOR.MINOR.PATCH tag.");
    }
    for (const name of ["school-update.json", "school-update.sig", "school-update.zip"]) {
      if (!result.assets.some((asset) => asset.name === name)) throw new Error(`GitHub release is missing ${name}.`);
    }
    console.log(tag.slice(1));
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

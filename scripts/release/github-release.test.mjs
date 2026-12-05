import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { test } from "node:test";
import { latestRelease, saveAsset } from "../../release/runtime/scripts/windows/github-release.mjs";
import { mkdtemp, readFile, writeFile, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

function response({ status = 200, url, location, body } = {}) {
  return {
    status,
    ok: status >= 200 && status < 300,
    url,
    headers: new Headers(location ? { location } : {}),
    body: body == null ? null : Readable.toWeb(Readable.from([body])),
  };
}

test("interrupted and truncated packages are removed and a fresh retry succeeds", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "sabaq-download-"));
  const file = path.join(folder, "school-update.zip");
  try {
    const interrupted = async () => ({
      ok: true,
      body: Readable.toWeb(Readable.from((async function* () {
        yield Buffer.from("ab");
        throw new Error("connection interrupted");
      })())),
    });
    await assert.rejects(saveAsset(folder, "0.3.6", "school-update.zip", 4, 1000, undefined, interrupted), /interrupted/);
    await assert.rejects(access(file));
    await assert.rejects(saveAsset(folder, "0.3.6", "school-update.zip", 4, 1000, undefined,
      async () => response({ body: "ab" })), /Incomplete GitHub package/);
    await assert.rejects(access(file));
    await saveAsset(folder, "0.3.6", "school-update.zip", 4, 1000, undefined,
      async () => response({ body: "abcd" }));
    assert.equal(await readFile(file, "utf8"), "abcd");
  } finally { await rm(folder, { recursive: true, force: true }); }
});

test("package download retries a transient connection interruption", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "sabaq-download-retry-"));
  let calls = 0;
  try {
    await saveAsset(folder, "0.3.6", "school-update.zip", 4, 1000, undefined, async () => {
      calls += 1;
      if (calls === 1) return {
        ok: true,
        body: Readable.toWeb(Readable.from((async function* () { yield Buffer.from("ab"); throw new Error("connection interrupted"); })())),
      };
      return response({ body: "abcd" });
    });
    assert.equal(calls, 2);
    assert.equal(await readFile(path.join(folder, "school-update.zip"), "utf8"), "abcd");
  } finally { await rm(folder, { recursive: true, force: true }); }
});

test("failed exclusive download preserves an existing asset", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "sabaq-download-"));
  const file = path.join(folder, "school-update.zip");
  try {
    await writeFile(file, "existing verified asset");
    await assert.rejects(saveAsset(folder, "0.3.6", "school-update.zip", 4, 1000, undefined,
      async () => response({ body: "abcd" })), { code: "EEXIST" });
    assert.equal(await readFile(file, "utf8"), "existing verified asset");
  } finally { await rm(folder, { recursive: true, force: true }); }
});

test("latest stable release lookup falls back from GitHub API 403 to the public tag page", async () => {
  const requests = [];
  const fetcher = async (url) => {
    requests.push(String(url));
    if (requests.length === 1) return response({ status: 403, url: String(url) });
    if (requests.length === 2) return response({ status: 302, url: String(url), location: "https://github.com/faheemtaj29/School-System/releases/tag/v0.3.4" });
    return response({ status: 200, url: "https://github.com/faheemtaj29/School-System/releases/tag/v0.3.4", body: "release page" });
  };

  assert.equal(await latestRelease(fetcher), "0.3.4");
  assert.equal(requests.length, 3);
  assert.match(requests[1], /github\.com\/faheemtaj29\/School-System\/releases\/latest$/);
});

test("latest stable release lookup falls back from GitHub API 429", async () => {
  const fetcher = async (url) => String(url).includes("api.github.com")
    ? response({ status: 429, url: String(url) })
    : response({ status: 200, url: "https://github.com/faheemtaj29/School-System/releases/tag/v1.2.3", body: "release page" });

  assert.equal(await latestRelease(fetcher), "1.2.3");
});

test("latest release API response still validates stable tag and signed update assets", async () => {
  const release = {
    tag_name: "v2.4.1",
    assets: ["school-update.json", "school-update.sig", "school-update.zip"].map((name) => ({ name })),
  };
  const fetcher = async (url) => response({
    status: 200,
    url: String(url),
    body: JSON.stringify(release),
  });

  assert.equal(await latestRelease(fetcher), "2.4.1");
});

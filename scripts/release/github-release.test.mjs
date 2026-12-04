import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { test } from "node:test";
import { latestRelease } from "../../release/runtime/scripts/windows/github-release.mjs";

function response({ status = 200, url, location, body } = {}) {
  return {
    status,
    ok: status >= 200 && status < 300,
    url,
    headers: new Headers(location ? { location } : {}),
    body: body == null ? null : Readable.toWeb(Readable.from([body])),
  };
}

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

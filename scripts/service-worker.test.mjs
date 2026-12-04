import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

test("the offline worker removes the old HTML cache and never caches a school page", async () => {
  const handlers = new Map();
  const purged = [];
  runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
    URL,
    Response,
    fetch: async () => { throw new Error("Offline"); },
    caches: { delete: async (key) => purged.push(key) },
    self: {
      addEventListener: (name, handler) => handlers.set(name, handler),
      location: { origin: "https://school.example" },
      skipWaiting: async () => {},
      clients: { claim: async () => {} },
    },
  });

  let activation;
  handlers.get("activate")({ waitUntil: (promise) => { activation = promise; } });
  await activation;
  assert.deepEqual(purged, ["seek-school-shell-v1"]);

  let offline;
  const navigate = (pathname, respondWith) => handlers.get("fetch")({
    request: { url: `https://school.example${pathname}`, method: "GET", mode: "navigate" },
    respondWith,
  });
  navigate("/dashboard", (response) => { offline = response; });
  const response = await offline;
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.match(await response.text(), /server is unavailable/);
  navigate("/api/students", () => assert.fail("The worker must leave API requests alone"));
});

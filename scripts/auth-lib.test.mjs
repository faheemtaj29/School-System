import test from "node:test";
import assert from "node:assert/strict";

import { hashPassword, verifyPassword, verifySetupKey } from "../src/backend/lib/password.ts";
import { clientIp, hitRateLimit, resetRateLimit } from "../src/backend/lib/rateLimit.ts";
import { createSessionToken, verifySessionToken } from "../src/backend/lib/session.ts";
import { isPublicRequestPath } from "../src/lib/public-request-path.ts";

test("public routing only exempts declared assets and exact path segments", () => {
  assert.equal(isPublicRequestPath("/manifest.webmanifest"), true);
  assert.equal(isPublicRequestPath("/api/auth/login"), true);
  assert.equal(isPublicRequestPath("/api/settings/logo"), true);
  assert.equal(isPublicRequestPath("/api/settings/updates"), false);
  assert.equal(isPublicRequestPath("/api/settings/logo-settings"), false);
  assert.equal(isPublicRequestPath("/uploads/lectures/example.pdf"), false);
});

test("password hashes and verifies", async () => {
  const hash = await hashPassword("Sabaq@12345");
  assert.notEqual(hash, "Sabaq@12345");
  assert.equal(await verifyPassword("Sabaq@12345", hash), true);
  assert.equal(await verifyPassword("wrong-password", hash), false);
});

test("first-admin setup requires the configured strong setup key", () => {
  const key = "a".repeat(64);
  assert.equal(verifySetupKey(key, undefined), false);
  assert.equal(verifySetupKey("short", "short"), false);
  assert.equal(verifySetupKey("b".repeat(64), key), false);
  assert.equal(verifySetupKey(key, key), true);
});

test("rateLimit blocks after limit and resets", () => {
  const key = `test-login:${Date.now()}:${Math.random()}`;
  assert.deepEqual(hitRateLimit(key, 2, 60_000), { allowed: true, retryAfter: 0 });
  assert.deepEqual(hitRateLimit(key, 2, 60_000), { allowed: true, retryAfter: 0 });
  const blocked = hitRateLimit(key, 2, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfter >= 1);
  resetRateLimit(key);
  assert.deepEqual(hitRateLimit(key, 2, 60_000), { allowed: true, retryAfter: 0 });
});

test("clientIp ignores forwarded headers unless TRUST_PROXY is enabled", () => {
  const req = new Request("http://localhost", {
    headers: { "x-forwarded-for": "1.2.3.4", "x-real-ip": "5.6.7.8" },
  });
  const prev = process.env.TRUST_PROXY;
  try {
    delete process.env.TRUST_PROXY;
    assert.equal(clientIp(req), "unknown");
    process.env.TRUST_PROXY = "1";
    assert.equal(clientIp(req), "1.2.3.4");
  } finally {
    if (prev == null) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prev;
  }
});

test("session token creates and verifies, rejects tampered token", async () => {
  const prev = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-secret-0123456789-test-secret-0123456789";
  try {
    const token = await createSessionToken({
      id: "u1",
      email: "admin@example.com",
      name: "Admin",
      role: "admin",
      accessRoleKey: "owner",
      permissions: ["*"],
      isOwner: true,
    });
    const session = await verifySessionToken(token);
    assert.ok(session);
    assert.equal(session.id, "u1");
    assert.equal(session.email, "admin@example.com");
    assert.equal(session.role, "admin");
    assert.equal(session.isOwner, true);

    const bad = await verifySessionToken(token + "tampered");
    assert.equal(bad, null);
  } finally {
    if (prev == null) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prev;
  }
});

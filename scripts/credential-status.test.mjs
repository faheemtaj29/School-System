import test from "node:test";
import assert from "node:assert/strict";
import { credentialStatus } from "../src/backend/lib/credentialStatus.ts";

test("a course without a credential reports none", () => {
  const status = credentialStatus({ credentialType: "none" }, { status: "active", progress: 80 });
  assert.equal(status.type, "none");
  assert.equal(status.state, "none");
  assert.equal(status.eligible, false);
});

test("progress below the course minimum stays in progress", () => {
  const status = credentialStatus(
    { credentialType: "certificate", minimumProgressPercent: 90 },
    { status: "active", progress: 72 },
  );
  assert.equal(status.state, "in-progress");
  assert.equal(status.eligible, false);
  assert.equal(status.remainingPercent, 18);
});

test("reaching the minimum makes the credential ready", () => {
  const status = credentialStatus(
    { credentialType: "diploma", minimumProgressPercent: 80 },
    { status: "active", progress: 80 },
  );
  assert.equal(status.state, "ready");
  assert.equal(status.eligible, true);
  assert.equal(status.remainingPercent, 0);
});

test("a completed enrollment is eligible even below the minimum", () => {
  const status = credentialStatus(
    { credentialType: "certificate", minimumProgressPercent: 100 },
    { status: "completed", progress: 60 },
  );
  assert.equal(status.eligible, true);
  assert.equal(status.state, "ready");
});

test("an issued credential stays issued", () => {
  const status = credentialStatus(
    { credentialType: "diploma", minimumProgressPercent: 100 },
    { status: "active", progress: 10 },
    true,
  );
  assert.equal(status.state, "issued");
  assert.equal(status.issued, true);
  assert.equal(status.eligible, true);
});

test("progress and minimum are clamped to 0–100", () => {
  const high = credentialStatus({ credentialType: "certificate", minimumProgressPercent: 140 }, { status: "active", progress: 210 });
  assert.equal(high.percent, 100);
  assert.equal(high.minimum, 100);
  assert.equal(high.state, "ready");
  const low = credentialStatus({ credentialType: "certificate", minimumProgressPercent: -10 }, { status: "active", progress: -5 });
  assert.equal(low.percent, 0);
  assert.equal(low.minimum, 0);
  assert.equal(low.state, "ready");
});

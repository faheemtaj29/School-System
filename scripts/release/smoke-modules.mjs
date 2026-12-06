import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";
import { verifyFormWrites } from "./smoke-form-writes.mjs";

const [appDirectory, mongod] = process.argv.slice(2);
if (!appDirectory || !mongod) {
  throw new Error("Usage: node scripts/release/smoke-modules.mjs <unpacked application> <mongod executable>");
}

async function portForLocalTest() {
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function ready(process, check, label) {
  for (let i = 0; i < 40; i++) {
    if (process.exitCode !== null) throw new Error(`${label} stopped before startup.`);
    if (await check().catch(() => false)) return;
    await delay(500);
  }
  throw new Error(`${label} did not start.`);
}

async function applyPackagedMigrations(appDirectory, uri) {
  const runner = path.join(appDirectory, "scripts", "migrations", "run.js");
  const migration = spawn(process.execPath, [runner, "up"], {
    cwd: appDirectory,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, MONGODB_URI: uri },
  });
  let output = "";
  migration.stdout.setEncoding("utf8").on("data", (chunk) => { output += chunk; });
  migration.stderr.setEncoding("utf8").on("data", (chunk) => { output += chunk; });
  const [code, signal] = await once(migration, "close");
  if (code !== 0) {
    throw new Error(`Packaged database migrations failed (${signal ?? `exit ${code}`}):\n${output}`);
  }
  console.log(output.trim() || "Applied packaged database migrations.");
}

const temporary = await mkdtemp(path.join(tmpdir(), "sabaq-module-smoke-"));
const children = [];
try {
  const mongoPort = await portForLocalTest();
  const database = path.join(temporary, "mongo");
  await mkdir(database);
  const uri = `mongodb://127.0.0.1:${mongoPort}/school_audit?serverSelectionTimeoutMS=800`;
  const mongo = spawn(path.resolve(mongod), [
    "--dbpath", database, "--bind_ip", "127.0.0.1", "--port", String(mongoPort),
    "--logpath", path.join(temporary, "mongo.log"),
  ], { windowsHide: true, stdio: "ignore" });
  children.push(mongo);
  await once(mongo, "spawn");
  await ready(mongo, async () => {
    const connection = mongoose.createConnection(uri);
    try {
      await connection.asPromise();
      return true;
    } finally {
      await connection.close();
    }
  }, "Isolated MongoDB");
  // A real update applies its packaged migrations before activating the new app.
  // Keep this smoke test in the same order so the health check sees the migrated DB.
  await applyPackagedMigrations(path.resolve(appDirectory), uri);

  const appPort = await portForLocalTest();
  const origin = `http://127.0.0.1:${appPort}`;
  const setupKey = randomBytes(32).toString("hex");
  const healthKey = randomBytes(32).toString("hex");
  const app = spawn(process.execPath, ["server.js"], {
    cwd: path.resolve(appDirectory),
    windowsHide: true,
    stdio: ["ignore", "inherit", "inherit"],
    env: {
      ...process.env,
      NODE_ENV: "production",
      HOSTNAME: "127.0.0.1",
      PORT: String(appPort),
      MONGODB_URI: uri,
      JWT_SECRET: randomBytes(32).toString("hex"),
      SCHOOL_SETUP_KEY: setupKey,
      SCHOOL_HEALTH_KEY: healthKey,
      SCHOOL_TRUSTED_LAN_HTTP: "1",
      SCHOOL_DATA_DIR: path.join(temporary, "school-data"),
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  children.push(app);
  await once(app, "spawn");

  const request = (route, init = {}) => fetch(origin + route, {
    ...init,
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
  });
  const json = (method, body) => ({
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  await ready(app, async () => (await request("/manifest.webmanifest")).ok, "Isolated Sabaq");
  assert.equal((await request("/login")).status, 200);
  assert.equal((await request("/api/students")).status, 401);
  const admin = {
    name: "Audit Admin",
    email: "admin@audit.example",
    password: randomBytes(18).toString("hex"),
  };
  assert.equal((await request("/api/auth/login", json("PUT", { ...admin, setupKey: randomBytes(32).toString("hex") }))).status, 403);
  assert.equal((await request("/api/auth/login", json("PUT", { ...admin, setupKey }))).status, 201);
  assert.equal((await request("/api/auth/login", json("PUT", { ...admin, setupKey }))).status, 403);
  const login = await request("/api/auth/login", json("POST", { email: admin.email, password: admin.password }));
  assert.equal(login.status, 200);
  const cookie = login.headers.getSetCookie()[0]?.split(";")[0];
  assert.ok(cookie, "Admin login did not set a session cookie.");
  const headers = { cookie };

  const modules = [
    "/api/settings", "/api/dashboard", "/api/students", "/api/teachers", "/api/staff",
    "/api/classes", "/api/subjects", "/api/fees", "/api/attendance?date=2026-12-03",
    "/api/notices", "/api/homework", "/api/inventory", "/api/exams", "/api/hr",
    "/api/elearning", "/api/elearning?kind=program", "/api/elearning?kind=program-award", "/api/timetable", "/api/library/books", "/api/accounting?view=accounts", "/api/campus",
    "/api/academics", "/api/access-roles", "/api/chat", "/api/assistant/analytics", "/api/frontdesk", "/api/history",
    "/api/parties", "/api/programs", "/api/sessions", "/api/student-leaves", "/api/taxes",
  ];
  for (const route of modules) {
    const result = await request(route, { headers });
    assert.equal(result.status, 200, `${route} did not load for an administrator.`);
    assert.match(result.headers.get("content-type") ?? "", /application\/json/, route);
    await result.json();
    console.log(`PASS ${route}`);
  }
  const book = { title: "Audit Book", author: "Audit Fixture", totalCopies: 1 };
  const addBook = json("POST", book);
  assert.equal((await request("/api/library/books", {
    ...addBook, headers: { ...addBook.headers, cookie },
  })).status, 201);
  const library = await request("/api/library/books?q=Audit%20Book", { headers });
  assert.equal(library.status, 200);
  assert.match(await library.text(), /Audit Book/);
  await verifyFormWrites(request, cookie, uri, path.resolve(appDirectory));
  const health = await request("/api/public/school-health", { headers: { "x-school-health": healthKey } });
  assert.equal(health.status, 200);
  assert.equal((await health.json()).migrationsPending, 0);
  assert.equal((await request("/api/auth/logout", { method: "POST", headers })).status, 200);
  console.log(`Passed login, setup, protected routing, health, library write/read and ${modules.length} module reads on an isolated database.`);
} finally {
  for (const child of children.reverse()) {
    if (child.exitCode === null && child.signalCode === null) {
      const closed = once(child, "exit");
      child.kill();
      await closed;
    }
  }
  await rm(temporary, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 });
}

import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { mkdtemp, mkdir, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";

const [previousZip, candidateZip, mongod] = process.argv.slice(2);
if (!previousZip || !candidateZip || !mongod) {
  throw new Error("Usage: node scripts/release/smoke-upgrade.mjs <previous school-update.zip> <candidate school-update.zip> <mongod executable>");
}

async function freePort() {
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function waitFor(child, check, label) {
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) throw new Error(`${label} stopped before becoming ready.`);
    if (await check().catch(() => false)) return;
    await delay(500);
  }
  throw new Error(`${label} did not become ready.`);
}

function spawnNode(args, options = {}) {
  const child = spawn(process.execPath, args, { windowsHide: true, stdio: "inherit", ...options });
  child.once("error", (error) => { throw error; });
  return child;
}

async function finish(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const closed = once(child, "exit");
  child.kill();
  await closed;
}

async function unpack(zip, directory) {
  await mkdir(directory, { recursive: true });
  const child = spawn("tar.exe", ["-xf", zip, "-C", directory], { windowsHide: true, stdio: "inherit" });
  const [code, signal] = await once(child, "close");
  if (code !== 0) throw new Error(`Could not unpack ${path.basename(zip)} (${signal || code}).`);
}

async function verifyManifest(zip) {
  const manifestPath = path.join(path.dirname(zip), "school-update.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const file = await stat(zip);
  const hash = createHash("sha256").update(await readFile(zip)).digest("hex");
  assert.equal(manifest.bytes, file.size, `${path.basename(zip)} size does not match its manifest.`);
  assert.equal(manifest.sha256, hash, `${path.basename(zip)} hash does not match its manifest.`);
  assert.equal(manifest.product, "sabaq-school-windows-x64");
  return manifest;
}

async function applyMigrations(directory, uri) {
  const migration = spawnNode([path.join(directory, "scripts", "migrations", "run.js"), "up"], {
    cwd: directory,
    env: { ...process.env, MONGODB_URI: uri },
  });
  const [code, signal] = await once(migration, "close");
  if (code !== 0) throw new Error(`Migrations failed in ${path.basename(directory)} (${signal || code}).`);
}

const previous = await verifyManifest(previousZip);
const candidate = await verifyManifest(candidateZip);
assert.ok(previous.version.localeCompare(candidate.version, undefined, { numeric: true }) < 0,
  "The previous package must be older than the release candidate.");

const temporary = await mkdtemp(path.join(tmpdir(), "sabaq-upgrade-smoke-"));
const children = [];
try {
  const oldDirectory = path.join(temporary, "previous");
  const newDirectory = path.join(temporary, "candidate");
  await Promise.all([unpack(path.resolve(previousZip), oldDirectory), unpack(path.resolve(candidateZip), newDirectory)]);

  const mongoPort = await freePort();
  const mongoDirectory = path.join(temporary, "mongo");
  await mkdir(mongoDirectory);
  const uri = `mongodb://127.0.0.1:${mongoPort}/school_upgrade?serverSelectionTimeoutMS=800`;
  const mongo = spawn(path.resolve(mongod), [
    "--dbpath", mongoDirectory, "--bind_ip", "127.0.0.1", "--port", String(mongoPort),
    "--logpath", path.join(temporary, "mongo.log"),
  ], { windowsHide: true, stdio: "ignore" });
  children.push(mongo);
  await once(mongo, "spawn");
  await waitFor(mongo, async () => {
    const connection = mongoose.createConnection(uri);
    try { await connection.asPromise(); return true; }
    finally { await connection.close(); }
  }, "Isolated MongoDB");

  await applyMigrations(oldDirectory, uri);
  const probe = { _id: "pre-upgrade-record", marker: randomBytes(12).toString("hex"), createdAt: new Date() };
  const connection = await mongoose.createConnection(uri).asPromise();
  try { await connection.db.collection("release_upgrade_probe").insertOne(probe); }
  finally { await connection.close(); }

  const setupKey = randomBytes(32).toString("hex");
  const jwtSecret = randomBytes(32).toString("hex");
  const healthKey = randomBytes(32).toString("hex");
  const admin = { name: "Upgrade Audit Admin", email: "upgrade-admin@audit.example", password: randomBytes(18).toString("hex") };
  const studentNo = `UPG${randomBytes(4).toString("hex").toUpperCase()}`;

  async function startApp(directory) {
    const port = await freePort();
    const origin = `http://127.0.0.1:${port}`;
    const child = spawnNode(["server.js"], {
      cwd: directory,
      env: {
        ...process.env,
        NODE_ENV: "production",
        HOSTNAME: "127.0.0.1",
        PORT: String(port),
        MONGODB_URI: uri,
        JWT_SECRET: jwtSecret,
        SCHOOL_SETUP_KEY: setupKey,
        SCHOOL_HEALTH_KEY: healthKey,
        SCHOOL_TRUSTED_LAN_HTTP: "1",
        SCHOOL_DATA_DIR: path.join(temporary, "school-data"),
        NEXT_TELEMETRY_DISABLED: "1",
      },
    });
    children.push(child);
    await once(child, "spawn");
    const request = (route, init = {}) => fetch(origin + route, {
      ...init,
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
    });
    await waitFor(child, async () => (await request("/manifest.webmanifest")).ok, "Packaged app");
    return { child, request };
  }

  async function login(request) {
    const response = await request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: admin.email, password: admin.password }),
    });
    assert.equal(response.status, 200, "The pre-upgrade administrator could not log in.");
    const cookie = response.headers.getSetCookie()[0]?.split(";")[0];
    assert.ok(cookie, "Administrator login did not return a session.");
    return { cookie };
  }

  const oldApp = await startApp(oldDirectory);
  const setup = await oldApp.request("/api/auth/login", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...admin, setupKey }),
  });
  assert.equal(setup.status, 201, "Could not create the isolated pre-upgrade administrator.");
  const oldSession = await login(oldApp.request);
  const oldHeaders = { cookie: oldSession.cookie, "Content-Type": "application/json" };
  const classResponse = await oldApp.request("/api/classes", {
    method: "POST", headers: oldHeaders,
    body: JSON.stringify({ name: "Upgrade Smoke", section: "A", academicYear: "2026", capacity: 20, subjects: [] }),
  });
  const classData = await classResponse.json();
  assert.equal(classResponse.status, 201, `Could not create the pre-upgrade class (${classData.error || "unknown error"}).`);
  const { class: cls } = classData;
  const studentResponse = await oldApp.request("/api/students", {
    method: "POST", headers: oldHeaders,
    body: JSON.stringify({ firstName: "Preserved", lastName: "Student", admissionNo: studentNo, classId: cls._id, status: "active" }),
  });
  const studentData = await studentResponse.json();
  assert.equal(studentResponse.status, 201, `Could not create the pre-upgrade student (${studentData.error || "unknown error"}).`);

  await finish(oldApp.child);
  await applyMigrations(newDirectory, uri);
  const afterMigration = await mongoose.createConnection(uri).asPromise();
  try {
    const savedProbe = await afterMigration.db.collection("release_upgrade_probe").findOne({ _id: probe._id });
    assert.equal(savedProbe?.marker, probe.marker, "The candidate migration lost existing database data.");
  } finally { await afterMigration.close(); }

  const newApp = await startApp(newDirectory);
  const newSession = await login(newApp.request);
  const studentsResponse = await newApp.request(`/api/students?classId=${cls._id}`, { headers: { cookie: newSession.cookie } });
  assert.equal(studentsResponse.status, 200, "The upgraded app could not read students.");
  const students = (await studentsResponse.json()).students;
  assert.ok(students.some((student) => student.admissionNo === studentNo), "The upgraded app lost the pre-upgrade student record.");
  const health = await newApp.request("/api/public/school-health", { headers: { "x-school-health": healthKey } });
  assert.equal(health.status, 200);
  assert.equal((await health.json()).migrationsPending, 0, "Candidate migrations remain pending after upgrade.");
  console.log(`PASS isolated ${previous.version} → ${candidate.version} upgrade; admin and student data preserved; no pending migrations.`);
} finally {
  for (const child of children.reverse()) await finish(child);
  await rm(temporary, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 });
}

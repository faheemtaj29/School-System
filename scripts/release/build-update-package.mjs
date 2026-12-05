// Builds the signed update package that installed schools download:
//   school-update.zip, school-update.json (manifest), school-update.sig
// Same format the installed updater already verifies (format 1, epoch 1, RSA-SHA256, SHA-256).
//   node scripts/release/build-update-package.mjs --version 0.2.4 --out dist/release --rclone <path-to-rclone.exe>
// The signing key comes from SCHOOL_RELEASE_KEY_FILE or SCHOOL_RELEASE_PRIVATE_KEY, never from the repo.
import { createHash, createPrivateKey, createPublicKey, createVerify, sign } from "node:crypto";
import { cpSync, createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import JSZip from "jszip";
import { includePublicEntry, includeStandaloneEntry } from "./package-filters.mjs";

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i === -1 ? fallback : process.argv[i + 1]; };
const version = arg("version");
const out = path.resolve(arg("out", "dist/release"));
const buildDir = path.resolve(arg("build", ".next-production"));
const rcloneFile = arg("rclone");
const publicXml = path.resolve(arg("public-key", "release/release-public.xml"));
if (!/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(version ?? "")) throw new Error("Pass --version MAJOR.MINOR.PATCH.");

const fail = (message) => { console.error("PACKAGE BUILD FAILED: " + message); process.exit(1); };
const runtime = JSON.parse(readFileSync("release/runtime/runtime.json", "utf8"));
const stage = path.join(out, "payload");
rmSync(out, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });

// 1. Standalone server without secrets or school uploads.
const standalone = path.join(buildDir, "standalone");
if (!existsSync(path.join(standalone, "server.js"))) fail("standalone build missing. Build with SCHOOL_WINDOWS_PACKAGE=1 npm run local:build.");
// Exclude school-owned upload data, while keeping compiled routes such as
// .next-production/server/app/api/uploads/... .
cpSync(standalone, stage, { recursive: true, filter: (src) => includeStandaloneEntry(src, standalone) });

// 2. Static assets from the SAME build (BUILD_ID must match).
const sourceId = readFileSync(path.join(buildDir, "BUILD_ID"), "utf8").trim();
const payloadBuild = path.join(stage, ".next-production");
const payloadId = readFileSync(path.join(payloadBuild, "BUILD_ID"), "utf8").trim();
if (!sourceId || sourceId !== payloadId) fail("static assets and standalone payload come from different builds.");
if (existsSync(path.join(payloadBuild, "static"))) fail("staged payload already has a static folder.");
cpSync(path.join(buildDir, "static"), path.join(payloadBuild, "static"), { recursive: true });
cpSync("public", path.join(stage, "public"), {
  recursive: true,
  filter: (src) => includePublicEntry(src, "public"),
});

// 3. Updater / backup / rollback runtime (tracked in git under release/runtime).
cpSync("release/runtime/scripts", path.join(stage, "scripts"), { recursive: true });

// 3a. Database migrations are signed with the app and run by the installed updater
// before a new release is activated. Only runtime-ready CommonJS migrations ship.
mkdirSync(path.join(stage, "scripts/migrations"), { recursive: true });
cpSync("scripts/migrations/run.js", path.join(stage, "scripts/migrations/run.js"));
cpSync("migrations", path.join(stage, "migrations"), {
  recursive: true,
  filter: (src) => {
    const name = path.basename(src);
    if (statSync(src).isDirectory()) return true;
    return /\.(cjs|js)$/.test(name) && name !== "run.js";
  },
});
const rcloneTarget = path.join(stage, "scripts/windows/backup-runtime/rclone.exe");
if (!rcloneFile || !existsSync(rcloneFile)) fail("pass --rclone <path to rclone.exe>.");
const rcloneHash = createHash("sha256").update(readFileSync(rcloneFile)).digest("hex");
if (rcloneHash !== runtime.rclone.sha256) fail(`rclone.exe SHA-256 ${rcloneHash} does not match release/runtime/runtime.json.`);
cpSync(rcloneFile, rcloneTarget);
const npm = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm",
  ["install", `mongoose@${runtime.mongoose}`, "--prefix", path.join(stage, "scripts/windows"), "--omit=dev", "--no-audit", "--no-fund", "--ignore-scripts"],
  { stdio: "inherit", shell: process.platform === "win32" });
if (npm.status !== 0) {
  const sourceModules = path.resolve("node_modules");
  const targetModules = path.join(stage, "scripts/windows/node_modules");
  const copyRuntimeTree = (name, sourceParent, targetParent, seen = new Set()) => {
    const source = path.join(sourceParent, ...name.split("/"));
    const metadataPath = path.join(source, "package.json");
    if (!existsSync(metadataPath)) throw new Error(`Local runtime dependency ${name} is unavailable.`);
    const metadata = JSON.parse(readFileSync(metadataPath, "utf8"));
    const target = path.join(targetParent, ...name.split("/"));
    const key = `${target}:${name}@${metadata.version}`;
    if (seen.has(key)) return;
    seen.add(key);
    mkdirSync(path.dirname(target), { recursive: true });
    if (existsSync(target) && !existsSync(path.join(target, "package.json"))) rmSync(target, { recursive: true, force: true });
    if (!existsSync(target)) cpSync(source, target, { recursive: true });
    const installed = JSON.parse(readFileSync(path.join(target, "package.json"), "utf8"));
    if (name === "mongoose" && installed.version !== runtime.mongoose) {
      throw new Error(`Local Mongoose ${installed.version} does not match pinned ${runtime.mongoose}.`);
    }
    const dependencies = { ...metadata.dependencies, ...metadata.optionalDependencies };
    for (const dependencyName of Object.keys(dependencies)) {
      const dependencySource = path.join(sourceModules, ...dependencyName.split("/"));
      if (!existsSync(path.join(dependencySource, "package.json"))) {
        if (metadata.optionalDependencies?.[dependencyName]) continue;
        throw new Error(`Local runtime dependency ${dependencyName} is unavailable.`);
      }
      copyRuntimeTree(dependencyName, sourceModules, path.join(target, "node_modules"), seen);
    }
  };
  try {
    copyRuntimeTree("mongoose", sourceModules, targetModules);
    console.warn("npm registry unavailable; packaged the pinned Mongoose runtime from local node_modules.");
  } catch (error) {
    fail(error instanceof Error ? error.message : "could not install the sync worker's mongoose dependency.");
  }
}

// 4. Zip with forward-slash names.
const zip = new JSZip();
const add = (dir, prefix) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name), name = prefix + entry.name;
    if (entry.isDirectory()) add(full, name + "/");
    else zip.file(name, createReadStream(full), { date: new Date(0) });
  }
};
add(stage, "");
const zipPath = path.join(out, "school-update.zip");
await new Promise((resolve, reject) => {
  zip.generateNodeStream({ type: "nodebuffer", streamFiles: true, compression: "DEFLATE", compressionOptions: { level: 6 } })
    .pipe(createWriteStream(zipPath)).on("finish", resolve).on("error", reject);
});
const size = statSync(zipPath).size;
if (size > 1024 ** 3) fail("ZIP exceeds 1 GiB.");

// 5. Signed manifest (exact field order the updater expects).
const digest = createHash("sha256");
for await (const chunk of createReadStream(zipPath)) digest.update(chunk);
const manifest = Buffer.from(JSON.stringify({ format: 1, product: "sabaq-school-windows-x64", epoch: 1, version, bytes: size, sha256: digest.digest("hex") }) + "\n");
const pem = process.env.SCHOOL_RELEASE_KEY_FILE ? readFileSync(process.env.SCHOOL_RELEASE_KEY_FILE, "utf8") : process.env.SCHOOL_RELEASE_PRIVATE_KEY;
if (!pem) fail("set SCHOOL_RELEASE_KEY_FILE or SCHOOL_RELEASE_PRIVATE_KEY.");
const key = createPrivateKey(pem);
if (key.asymmetricKeyType !== "rsa" || key.asymmetricKeyDetails.modulusLength < 3072) fail("use an RSA key of at least 3072 bits.");
const signature = sign("sha256", manifest, key);

// 6. The signing key must be the one pinned in the installed updater.
const { n, e } = createPublicKey(key).export({ format: "jwk" });
const b64 = (v) => Buffer.from(v, "base64url").toString("base64");
const derivedXml = `<RSAKeyValue><Modulus>${b64(n)}</Modulus><Exponent>${b64(e)}</Exponent></RSAKeyValue>`;
if (!existsSync(publicXml) || readFileSync(publicXml, "utf8").trim() !== derivedXml) fail("signing key does not match release/release-public.xml (the key pinned in installed schools). Refusing to publish a package no school would accept.");
const verifier = createVerify("sha256").update(manifest);
if (!verifier.verify(createPublicKey(key), signature)) fail("signature self-check failed.");

writeFileSync(path.join(out, "school-update.json"), manifest);
writeFileSync(path.join(out, "school-update.sig"), signature);
console.log(`Built ${version}: ${(size / 1048576).toFixed(1)} MB, sha256 ${JSON.parse(manifest).sha256}`);

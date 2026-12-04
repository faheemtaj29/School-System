import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const action = process.argv[2];
if (action !== "build" && action !== "start") {
  console.error("Use: npm run local:build, then npm run local:start");
  process.exit(1);
}

const nextBin = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
// Local previews remain private by default. The school service explicitly sets
// SCHOOL_SERVER_HOST=0.0.0.0 so other computers on the trusted LAN can use it.
const host = process.env.SCHOOL_SERVER_HOST || "127.0.0.1";
const args = action === "build"
  ? [nextBin, "build", "--webpack"]
  : [nextBin, "start", "--hostname", host, "--port", process.argv[3] || "3002"];
const buildEnv = action === "build"
  ? { MONGODB_URI: "mongodb://127.0.0.1:1/school_build?serverSelectionTimeoutMS=500" }
  : {};
const child = spawn(process.execPath, args, {
  cwd: fileURLToPath(new URL("..", import.meta.url)),
  // Never reuse the interactive/dev build output. Windows may keep that folder
  // locked after an interrupted build; production gets its own clean artifact.
  env: { ...process.env, ...buildEnv, SCHOOL_DEV_DIST_DIR: ".next-production" },
  stdio: "inherit",
});
child.on("error", (error) => { console.error(error); process.exitCode = 1; });
child.on("exit", (code) => { process.exitCode = code || 0; });

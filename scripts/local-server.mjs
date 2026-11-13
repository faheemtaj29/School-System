import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const action = process.argv[2];
if (action !== "build" && action !== "start") {
  console.error("Use: npm run local:build, then npm run local:start");
  process.exit(1);
}

const nextBin = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
const args = action === "build"
  ? [nextBin, "build", "--webpack"]
  : [nextBin, "start", "--hostname", "127.0.0.1", "--port", process.argv[3] || "3002"];
const child = spawn(process.execPath, args, {
  cwd: fileURLToPath(new URL("..", import.meta.url)),
  env: { ...process.env, SCHOOL_DEV_DIST_DIR: ".next-local-prod" },
  stdio: "inherit",
});
child.on("error", (error) => { console.error(error); process.exitCode = 1; });
child.on("exit", (code) => { process.exitCode = code || 0; });

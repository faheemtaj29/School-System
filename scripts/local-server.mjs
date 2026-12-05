import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;

const action = process.argv[2];
if (action !== "build" && action !== "start" && action !== "preview") {
  console.error("Use: npm run local:build, then npm run local:start");
  process.exit(1);
}

const nextBin = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
// Local previews remain private by default. The school service explicitly sets
// SCHOOL_SERVER_HOST=0.0.0.0 so other computers on the trusted LAN can use it.
const preview = action === "preview";
const host = process.env.SCHOOL_SERVER_HOST || "127.0.0.1";
let port = process.argv[3] || (preview ? "3003" : "3002");
// Allow a release audit build to run beside the browser preview's active output.
const childEnv = { ...process.env, SCHOOL_DEV_DIST_DIR: process.env.SCHOOL_DEV_DIST_DIR || ".next-production" };

if (preview) {
  if (port === "3002") {
    console.error("Port 3002 belongs to the installed school server. Use a different preview port.");
    process.exit(1);
  }

  // Load the same local env files Next.js uses, then point preview at a separate
  // database on the local MongoDB service. Never let a preview write to the
  // school database configured in .env.local.
  loadEnvConfig(process.cwd(), true);
  const configuredUri = process.env.MONGODB_URI;
  if (!configuredUri) {
    console.error("MONGODB_URI is missing. Configure .env.local before starting a preview.");
    process.exit(1);
  }

  let database;
  try {
    const uri = new URL(configuredUri);
    if (!(["mongodb:", "mongodb+srv:"].includes(uri.protocol)) ||
        !(["127.0.0.1", "localhost", "::1"].includes(uri.hostname))) {
      throw new Error("Preview requires a local MongoDB URI.");
    }
    const mongoPort = uri.port || (uri.protocol === "mongodb:" ? "27017" : "");
    if (mongoPort !== "27017") {
      throw new Error("Preview must use the development MongoDB on port 27017; the installed school database is separate.");
    }
    database = decodeURIComponent(uri.pathname.replace(/^\/+/, "").split("/")[0]);
    if (!database) throw new Error("MongoDB URI must name a database.");
    uri.pathname = `/${database}-preview`;
    childEnv.MONGODB_URI = uri.toString();
    database = `${database}-preview`;
  } catch (error) {
    console.error(`Cannot safely isolate preview: ${error.message}`);
    process.exit(1);
  }
  console.log(`Starting isolated preview on 127.0.0.1:${port} with database ${database}.`);
}

const args = action === "build"
  ? [nextBin, "build", "--webpack"]
  : [nextBin, "start", "--hostname", host, "--port", port];
const buildEnv = action === "build"
  ? { MONGODB_URI: "mongodb://127.0.0.1:1/school_build?serverSelectionTimeoutMS=500" }
  : {};
const child = spawn(process.execPath, args, {
  cwd: fileURLToPath(new URL("..", import.meta.url)),
  // Never reuse the interactive/dev build output. Windows may keep that folder
  // locked after an interrupted build; production gets its own clean artifact.
  env: { ...childEnv, ...buildEnv },
  stdio: "inherit",
});
child.on("error", (error) => { console.error(error); process.exitCode = 1; });
child.on("exit", (code) => { process.exitCode = code || 0; });

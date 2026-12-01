import { randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { jsonError, jsonOk, requireAuth } from "@/backend/lib/http";

const schedules = ["off", "daily", "weekly"];

function readPreferences(data: string) {
  return readFile(path.join(data, "backup-preferences.json"), "utf8").then(JSON.parse).catch(() => null);
}

async function backupInfo(data: string) {
  const [state, preferences, request] = await Promise.all([
    readFile(path.join(data, "..", "version", "backup-status.json"), "utf8").then(JSON.parse).catch(() => null),
    readPreferences(data),
    readFile(path.join(data, "backup-request.txt"), "utf8").then((value) => value.trim()).catch(() => ""),
  ]);
  return {
    supported: !!state,
    schedule: schedules.includes(preferences?.schedule) ? preferences.schedule as string : "off",
    googleDrive: preferences?.googleDrive === true,
    driveConfigured: state?.driveConfigured === true,
    driveMode: state?.driveMode === "mirror" || state?.driveMode === "api" ? state.driveMode as string : null,
    localResult: typeof state?.localResult === "string" ? state.localResult as string : "idle",
    driveResult: typeof state?.driveResult === "string" ? state.driveResult as string : "off",
    lastLocalAt: typeof state?.lastLocalAt === "string" ? state.lastLocalAt as string : null,
    lastDriveAt: typeof state?.lastDriveAt === "string" ? state.lastDriveAt as string : null,
    pcCopyPath: typeof state?.pcCopyPath === "string" ? state.pcCopyPath as string : null,
    pcCopyResult: typeof state?.pcCopyResult === "string" ? state.pcCopyResult as string : "off",
    lastPcCopyAt: typeof state?.lastPcCopyAt === "string" ? state.lastPcCopyAt as string : null,
    pending: /^[a-f0-9]{32}$/.test(request) && request !== state?.request,
  };
}

async function atomicWrite(data: string, name: string, content: string) {
  const temporary = path.join(data, `.backup-${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, content, { flag: "wx" });
    await rename(temporary, path.join(data, name));
  } finally {
    await rm(temporary, { force: true }).catch(() => undefined);
  }
}

export async function GET() {
  const { error } = await requireAuth(["admin"]);
  if (error) return error;
  const data = process.env.SCHOOL_DATA_DIR;
  return jsonOk(data ? await backupInfo(data) : null);
}

export async function PUT(request: Request) {
  const { error } = await requireAuth(["admin"]);
  if (error) return error;
  const data = process.env.SCHOOL_DATA_DIR;
  if (!data) return jsonError("Server backups are not available.", 409);
  const current = await backupInfo(data);
  if (!current.supported) return jsonError("Windows backup maintenance is not ready.", 409);
  const body = await request.json().catch(() => null);
  if (!schedules.includes(body?.schedule) || typeof body?.googleDrive !== "boolean") {
    return jsonError("Choose a backup schedule and destination.");
  }
  if (body.googleDrive && !current.googleDrive && !current.driveConfigured) {
    return jsonError("Connect encrypted Google Drive backup on the server first.", 409);
  }
  try {
    const previous = await readPreferences(data);
    const scheduleChangedAt = previous?.schedule === body.schedule && typeof previous?.scheduleChangedAt === "string"
      ? previous.scheduleChangedAt
      : new Date().toISOString();
    await atomicWrite(data, "backup-preferences.json", JSON.stringify({
      schedule: body.schedule, googleDrive: body.googleDrive, scheduleChangedAt,
    }));
    return jsonOk(await backupInfo(data));
  } catch {
    return jsonError("Could not save backup settings.", 500);
  }
}

export async function POST() {
  const { error } = await requireAuth(["admin"]);
  if (error) return error;
  const data = process.env.SCHOOL_DATA_DIR;
  if (!data) return jsonError("Server backups are not available.", 409);
  const current = await backupInfo(data);
  if (!current.supported) return jsonError("Windows backup maintenance is not ready.", 409);
  if (current.pending || current.localResult === "running") return jsonOk(current, 202);
  try {
    await atomicWrite(data, "backup-request.txt", randomUUID().replaceAll("-", ""));
    return jsonOk(await backupInfo(data), 202);
  } catch {
    return jsonError("Could not queue a backup.", 500);
  }
}

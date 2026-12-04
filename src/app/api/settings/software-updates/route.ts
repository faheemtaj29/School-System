import { randomUUID } from "node:crypto";
import { readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { autoUpdatePauseFile, isUpdateInterval, updatePhases } from "@/lib/software-updates";

const releaseApi = "https://api.github.com/repos/faheemtaj29/School-System/releases/latest";
const releaseVersion = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
const requiredAssets = ["school-update.json", "school-update.sig", "school-update.zip"];

function isNewer(candidate: string, installed: string) {
  const current = installed.split(".").map(Number);
  const next = candidate.split(".").map(Number);
  const firstDifference = next.findIndex((part, index) => part !== current[index]);
  return firstDifference !== -1 && next[firstDifference] > current[firstDifference];
}

async function intervalInfo(data: string | undefined) {
  if (!data) return null;
  const stored = await readFile(path.join(data, "update-interval.txt"), "utf8").catch(() => "");
  const minutes = Number(stored.trim());
  const status = await readFile(path.join(data, "..", "version", "update-check.json"), "utf8")
    .then((text) => JSON.parse(text))
    .catch(() => null);
  const result = ["checked", "paused", "retry"].find((value) => value === status?.result);
  const checkedAt = typeof status?.checkedAt === "string" ? Date.parse(status.checkedAt) : NaN;
  const intervalMinutes = isUpdateInterval(minutes) ? minutes : 5;
  const valid = !!result && Number.isFinite(checkedAt);
  const taskTime = typeof status?.nextTaskAt === "string" ? Date.parse(status.nextTaskAt) : NaN;
  const taskPeriod = 5 * 60_000;
  const due = checkedAt + intervalMinutes * 60_000;
  const hasTaskTime = Number.isFinite(taskTime) && taskTime > checkedAt;
  const next = result === "retry"
    ? hasTaskTime ? taskTime : checkedAt + taskPeriod
    : hasTaskTime ? taskTime + Math.max(0, Math.ceil((due - taskTime) / taskPeriod)) * taskPeriod : due;
  return {
    intervalMinutes,
    supported: valid,
    hasTaskTime: valid && hasTaskTime,
    overdue: valid && result !== "paused" && next < Date.now(),
    result: valid ? result : null,
    checkedAt: valid && result !== "paused" ? new Date(checkedAt).toISOString() : null,
    nextCheckAt: valid && result !== "paused"
      ? new Date(next).toISOString()
      : null,
  };
}

async function progressInfo(data: string | undefined) {
  if (!data) return null;
  const status = await readFile(path.join(data, "..", "version", "update-progress.json"), "utf8")
    .then(JSON.parse).catch(() => null);
  const phase = updatePhases.find((item) => item === status?.phase);
  const changedAt = typeof status?.changedAt === "string" ? Date.parse(status.changedAt) : NaN;
  if (!phase || !Number.isFinite(changedAt)) return null;
  return {
    phase,
    failedPhase: updatePhases.find((item) => item === status?.failedPhase) ?? null,
    version: typeof status.version === "string" && releaseVersion.test(status.version) ? status.version as string : null,
    changedAt: new Date(changedAt).toISOString(),
    message: typeof status.message === "string" && status.message ? status.message.slice(0, 300) : null,
  };
}

async function downloadInfo(data: string | undefined) {
  if (!data) return null;
  const status = await readFile(path.join(data, "download-progress.json"), "utf8")
    .then(JSON.parse).catch(() => null);
  const total = Number(status?.total);
  const downloaded = Number(status?.downloaded);
  if (!Number.isFinite(total) || total <= 0 || total > 1024 ** 3) return null;
  const position = Number.isFinite(downloaded) && downloaded >= 0 ? Math.min(downloaded, total) : 0;
  return { downloaded: position, total };
}

// The Windows maintenance task stages a signed package, then waits before installing it.
// The app only reads these files; the task runs as SYSTEM and owns the install itself.
async function autoInstallInfo(data: string | undefined, version: string | null) {
  if (!data) return null;
  const [pending, paused] = await Promise.all([
    readFile(path.join(data, "pending-update.json"), "utf8").then(JSON.parse).catch(() => null),
    stat(path.join(data, autoUpdatePauseFile)).then((item) => item.isFile()).catch(() => false),
  ]);
  const target = typeof pending?.version === "string" && releaseVersion.test(pending.version) ? pending.version as string : null;
  const installAt = Number(pending?.installAt);
  if (!target || !version || !isNewer(target, version) || !Number.isFinite(installAt) || installAt <= 0) {
    return paused ? { version: null, installAt: null, paused: true } : null;
  }
  const detectedAt = Number(pending?.detectedAt);
  return {
    version: target,
    installAt: new Date(installAt).toISOString(),
    detectedAt: Number.isFinite(detectedAt) && detectedAt > 0 ? new Date(detectedAt).toISOString() : null,
    paused,
    staged: true,
  };
}

async function rollbackInfo(data: string | undefined, version: string | null) {
  if (!data || !version) return null;
  const [status, request] = await Promise.all([
    readFile(path.join(data, "..", "version", "rollback-status.json"), "utf8").then(JSON.parse).catch(() => null),
    readFile(path.join(data, "rollback-request.json"), "utf8").then(JSON.parse).catch(() => null),
  ]);
  if (status?.current !== version) return null;
  const previous = typeof status.previous === "string" && releaseVersion.test(status.previous) && isNewer(version, status.previous)
    ? status.previous as string
    : null;
  const held = typeof status.held === "string" && releaseVersion.test(status.held) && !isNewer(version, status.held)
    ? status.held as string
    : null;
  const result = ["running", "done", "failed", "idle"].find((value) => value === status.result);
  return {
    previous, held, result,
    pending: request?.current === version && typeof request.id === "string" && /^[a-f0-9]{32}$/.test(request.id) &&
      request.id !== status.request,
  };
}

export async function GET(request: Request) {
  const { error } = await requireAuth(["admin"]);
  if (error) return error;

  const version = process.env.SCHOOL_RELEASE_VERSION || "";
  const installedVersion = releaseVersion.test(version) ? version : null;
  const data = process.env.SCHOOL_DATA_DIR;
  const [schedule, rollback, progress, download, autoInstall] = await Promise.all([
    intervalInfo(installedVersion ? data : undefined),
    rollbackInfo(data, installedVersion),
    progressInfo(installedVersion ? data : undefined),
    downloadInfo(installedVersion ? data : undefined),
    autoInstallInfo(installedVersion ? data : undefined, installedVersion),
  ]);
  const update = { installedVersion, schedule, rollback, progress, download, autoInstall };
  if (new URL(request.url).searchParams.get("check") !== "1") return jsonOk(update);

  try {
    const response = await fetch(releaseApi, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(7000),
      headers: { Accept: "application/vnd.github+json", "User-Agent": "Sabaq-School-Server" },
    });
    if (response.status === 404) return jsonOk({ ...update, status: "no-release" });
    if (response.status === 429 || (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0")) {
      return jsonOk({ ...update, status: "rate-limited" });
    }
    if (!response.ok) return jsonOk({ ...update, status: "unavailable" });
    const release = await response.json();
    const latestVersion = typeof release?.tag_name === "string" && release.tag_name.startsWith("v")
      ? release.tag_name.slice(1)
      : "";
    const assets = Array.isArray(release?.assets)
      ? release.assets.map((asset: { name?: unknown } | null) => asset?.name)
      : [];
    if (release?.draft || release?.prerelease || !releaseVersion.test(latestVersion) ||
      !requiredAssets.every((name) => assets.includes(name))) {
      return jsonOk({ ...update, status: "no-package" });
    }
    const status = !installedVersion ? "published" : isNewer(latestVersion, installedVersion) ? "available" : "current";
    return jsonOk({ ...update, latestVersion, status });
  } catch {
    return jsonOk({ ...update, status: "unavailable" });
  }
}

export async function POST(request: Request) {
  const { error } = await requireAuth(["admin"]);
  if (error) return error;
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return jsonError("Expected JSON.", 415);
  }
  const data = process.env.SCHOOL_DATA_DIR;
  const current = process.env.SCHOOL_RELEASE_VERSION || "";
  const body = await request.json().catch(() => null);
  if (body?.action === "update-now") {
    if (!data || !releaseVersion.test(current)) return jsonError("Windows updates are not available here.", 409);
    const temporary = path.join(data, `.update-request-${randomUUID()}.tmp`);
    try {
      await writeFile(temporary, randomUUID().replaceAll("-", ""), { flag: "wx" });
      await rename(temporary, path.join(data, "update-request.txt"));
      return jsonOk({ requested: true }, 202);
    } catch {
      return jsonError("Could not request the update.", 500);
    } finally {
      await rm(temporary, { force: true }).catch(() => undefined);
    }
  }
  if (body?.action === "pause-auto" || body?.action === "resume-auto") {
    if (!data || !releaseVersion.test(current)) return jsonError("Windows updates are not available here.", 409);
    const pauseFile = path.join(data, autoUpdatePauseFile);
    if (body.action === "resume-auto") {
      await rm(pauseFile, { force: true });
      return jsonOk({ paused: false });
    }
    const temporary = path.join(data, `.auto-update-pause-${randomUUID()}.tmp`);
    try {
      await writeFile(temporary, "paused\n", { flag: "wx" });
      await rename(temporary, pauseFile);
      return jsonOk({ paused: true });
    } catch {
      return jsonError("Could not pause automatic updates.", 500);
    } finally {
      await rm(temporary, { force: true }).catch(() => undefined);
    }
  }
  if (!data || !releaseVersion.test(current)) return jsonError("Windows rollback is not available.", 409);
  const rollback = await rollbackInfo(data, current);
  if (rollback?.pending || rollback?.result === "running") return jsonOk({ rollback }, 202);
  if (!rollback?.previous) return jsonError("No previous working release is available.", 409);
  if (body?.current !== current || body?.target !== rollback.previous) {
    return jsonError("The available rollback version changed. Refresh and try again.", 409);
  }
  const temporary = path.join(data, `.rollback-${randomUUID()}.tmp`);
  try {
    const id = randomUUID().replaceAll("-", "");
    await writeFile(temporary, JSON.stringify({ id, current, target: rollback.previous }), { flag: "wx" });
    await rename(temporary, path.join(data, "rollback-request.json"));
    return jsonOk({ rollback: { ...rollback, pending: true } }, 202);
  } catch {
    return jsonError("Could not queue rollback.", 500);
  } finally {
    await rm(temporary, { force: true }).catch(() => undefined);
  }
}

export async function PUT(request: Request) {
  const { error } = await requireAuth(["admin"]);
  if (error) return error;
  const data = process.env.SCHOOL_DATA_DIR;
  if (!data || !releaseVersion.test(process.env.SCHOOL_RELEASE_VERSION || "") || !(await intervalInfo(data))?.supported) {
    return jsonError("This Windows updater does not support changing the interval yet.", 409);
  }
  const body = await request.json().catch(() => null);
  if (!isUpdateInterval(body?.intervalMinutes)) return jsonError("Choose 5, 15, 30, 60 or 120 minutes.");
  const file = path.join(data, "update-interval.txt");
  const temporary = path.join(data, `.update-interval-${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, `${body.intervalMinutes}\n`, { flag: "wx" });
    await rename(temporary, file);
    return jsonOk({ schedule: await intervalInfo(data) });
  } catch {
    return jsonError("Could not save the update interval.", 500);
  } finally {
    await rm(temporary, { force: true }).catch(() => undefined);
  }
}

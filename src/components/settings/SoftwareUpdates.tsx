"use client";

import { useEffect, useState } from "react";
import { Download, Pause, Play, RefreshCw, RotateCcw } from "lucide-react";
import { Panel, inputClass } from "@/components/ui";
import { formatRemaining, isUpdateInterval, updateIntervals, type UpdateInterval, type UpdatePhase } from "@/lib/software-updates";

type Schedule = {
  intervalMinutes: UpdateInterval;
  supported: boolean;
  hasTaskTime?: boolean;
  overdue?: boolean;
  result: "checked" | "paused" | "retry" | null;
  checkedAt: string | null;
  nextCheckAt: string | null;
};

type AutoInstall = {
  version: string | null;
  installAt: string | null;
  detectedAt?: string | null;
  paused: boolean;
  staged?: boolean;
};

type UpdateInfo = {
  installedVersion: string | null;
  schedule: Schedule | null;
  rollback?: { previous: string | null; held: string | null; result?: string; pending: boolean } | null;
  progress?: { phase: UpdatePhase; version: string | null; changedAt: string; message?: string | null; failedPhase?: UpdatePhase | null } | null;
  download?: { downloaded: number; total: number } | null;
  autoInstall?: AutoInstall | null;
  latestVersion?: string;
  status?: "no-release" | "no-package" | "published" | "available" | "current" | "unavailable" | "rate-limited";
};

const progressLabels: Record<UpdatePhase, string> = {
  idle: "Waiting for the next scheduled check",
  checking: "Checking for updates",
  downloading: "Downloading the update",
  waiting: "Update downloaded; waiting for the automatic install time",
  verifying: "Verifying the signed package",
  preparing: "Preparing the release",
  migrating: "Applying database migrations",
  "backing-up": "Creating the pre-update backup",
  restarting: "Restarting and checking the server",
  installed: "Update installed",
  retry: "The update check could not complete; the server will retry",
  failed: "The update failed; the previous version stays active",
  paused: "Automatic updates are paused",
  held: "This release is on hold after rollback",
};

const phasePercent: Partial<Record<UpdatePhase, number>> = {
  checking: 5,
  downloading: 10,
  waiting: 50,
  verifying: 62,
  preparing: 70,
  migrating: 78,
  "backing-up": 84,
  restarting: 93,
  installed: 100,
};

const activeUpdatePhases = new Set<UpdatePhase>([
  "checking", "downloading", "verifying", "preparing", "migrating", "backing-up", "restarting",
]);

function describeCheck(info: UpdateInfo) {
  switch (info.status) {
    case "no-release": return "No GitHub release has been published yet.";
    case "no-package": return "The latest GitHub release has no compatible Windows update package.";
    case "published": return `GitHub has published version ${info.latestVersion}.`;
    case "available": return `Version ${info.latestVersion} is available. Press Install update to install it now, or let the server install it automatically 10 minutes after it downloads it.`;
    case "current": return "No newer Windows update is available.";
    case "rate-limited": return "GitHub is temporarily limiting update checks. The server will retry.";
    case "unavailable": return "GitHub could not be reached. Try again when the server is online.";
    default: return "";
  }
}

export function SoftwareUpdates() {
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [selected, setSelected] = useState<UpdateInterval | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [requestingRollback, setRequestingRollback] = useState(false);
  const [rollbackMessage, setRollbackMessage] = useState("");
  const [updateMessage, setUpdateMessage] = useState("");
  const [pausing, setPausing] = useState(false);
  const [requestedInstall, setRequestedInstall] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const pendingRollback = info?.rollback?.pending || info?.rollback?.result === "running";
  const installedVersion = info?.installedVersion;

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/settings/software-updates?check=1", {
      signal: controller.signal,
      credentials: "include",
    })
      .then(async (response) => {
        if (response.ok) setInfo(await response.json());
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!installedVersion) return;
    const controller = new AbortController();
    const timer = window.setInterval(() => {
      fetch("/api/settings/software-updates", {
        signal: controller.signal,
        cache: "no-store",
        credentials: "include",
      })
        .then(async (response) => {
          if (!response.ok) return;
          const update: UpdateInfo = await response.json();
          if (update.installedVersion && update.installedVersion !== installedVersion) window.location.reload();
          else setInfo((previous) => previous && { ...previous, ...update });
        })
        .catch(() => undefined);
    }, 5000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [installedVersion]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const phase = info?.progress?.phase;
    const active = !!phase && activeUpdatePhases.has(phase);
    if (active || phase === "installed" || phase === "failed") setRequestedInstall(false);
  }, [info?.progress?.phase]);

  if (!info) return null;
  const schedule = info.schedule;
  const minutes = selected ?? schedule?.intervalMinutes ?? 5;
  const nextCheck = schedule?.nextCheckAt ? new Date(schedule.nextCheckAt) : null;
  const updateInProgress = !!info.progress && activeUpdatePhases.has(info.progress.phase);
  const canInstall = info.status === "available" && !!info.installedVersion && !!info.latestVersion;
  const autoInstall = info.autoInstall;
  const installTarget = autoInstall?.installAt ? Date.parse(autoInstall.installAt) : NaN;
  const installAt = Number.isFinite(installTarget) ? new Date(installTarget) : null;
  const remaining = installAt ? installAt.getTime() - now : 0;
  const phase = info.progress?.phase;
  let percent = phase ? phasePercent[phase] ?? 0 : 0;
  if (phase === "downloading" && info.download && info.download.total > 0) {
    percent = 10 + Math.round((info.download.downloaded / info.download.total) * 40);
  }
  const waitingForInstall = requestedInstall && !updateInProgress && phase !== "installed" && phase !== "failed";
  const installedRecently = phase === "installed" && !!info.progress?.changedAt && (now - Date.parse(info.progress.changedAt)) < 120000;
  const showProgress = updateInProgress || phase === "waiting" || waitingForInstall || installedRecently;
  const pauseMessage = autoInstall?.paused ? "Automatic updates are paused." : "";

  async function requestUpdateNow() {
    setInstalling(true);
    setUpdateMessage("");
    try {
      const response = await fetch("/api/settings/software-updates", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update-now" }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? "Could not request the update.");
      }
      setRequestedInstall(true);
      setInfo((previous) => previous && {
        ...previous,
        progress: previous.progress && activeUpdatePhases.has(previous.progress.phase)
          ? previous.progress
          : { phase: "checking", version: previous.latestVersion ?? null, changedAt: new Date().toISOString() },
      });
      setUpdateMessage("Update requested. The server will start installing it now. Keep this page open to watch progress.");
    } catch (error) {
      setRequestedInstall(false);
      setUpdateMessage(error instanceof Error ? error.message : "Could not request the update. Try again.");
    } finally {
      setInstalling(false);
    }
  }

  async function setAutoPause(pause: boolean) {
    setPausing(true);
    setUpdateMessage("");
    try {
      const response = await fetch("/api/settings/software-updates", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: pause ? "pause-auto" : "resume-auto" }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not change the automatic update setting.");
      setInfo((previous) => previous && {
        ...previous,
        autoInstall: previous.autoInstall
          ? { ...previous.autoInstall, paused: !!result.paused }
          : { version: previous.latestVersion ?? null, installAt: null, paused: !!result.paused },
      });
      setUpdateMessage(result.paused
        ? "Automatic installs are paused. Use Install update when you are ready."
        : "Automatic installs are enabled again.");
    } catch (error) {
      setUpdateMessage(error instanceof Error ? error.message : "Could not change the automatic update setting.");
    } finally {
      setPausing(false);
    }
  }

  async function check() {
    setChecking(true);
    try {
      const response = await fetch("/api/settings/software-updates?check=1", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Update check failed");
      const result: UpdateInfo = await response.json();
      setInfo(result);
      setUpdateMessage("");
    } catch {
      setInfo((previous) => previous && { ...previous, status: "unavailable" });
    } finally {
      setChecking(false);
    }
  }

  async function saveInterval() {
    setSaving(true);
    setSaveMessage("");
    try {
      const response = await fetch("/api/settings/software-updates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intervalMinutes: minutes }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save the update interval.");
      setInfo((previous) => previous && { ...previous, schedule: result.schedule });
      setSelected(null);
      setSaveMessage("Update interval saved.");
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : "Could not save the update interval.");
    } finally {
      setSaving(false);
    }
  }

  async function requestRollback() {
    const target = info?.rollback?.previous;
    if (!target || !installedVersion || !window.confirm(
      `Roll back from ${installedVersion} to ${target}? The server will create a backup and briefly restart. Current school data will not be restored from backup.`,
    )) return;
    setRequestingRollback(true);
    setRollbackMessage("");
    try {
      const response = await fetch("/api/settings/software-updates", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current: installedVersion, target }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not queue rollback.");
      setInfo((previous) => previous && { ...previous, rollback: result.rollback });
    } catch (error) {
      setRollbackMessage(error instanceof Error ? error.message : "Could not queue rollback.");
    } finally {
      setRequestingRollback(false);
    }
  }

  return (
    <Panel title="Software Updates" exportable={false}>
      <div className="stack">
        <div>
          <strong>Installed version:</strong>{" "}
          {info.installedVersion || "This website is not running from a managed Windows release."}
        </div>
        {info.installedVersion && (
          <>
            <div>By default, the Windows server automatically checks GitHub and downloads and installs eligible signed updates.</div>
            <div role="status">
              <strong>Server progress:</strong>{" "}
              {info.progress
                ? `${progressLabels[info.progress.phase]}${info.progress.version ? ` (v${info.progress.version})` : ""}`
                : "Detailed progress is unavailable until the Windows maintenance runtime is upgraded."}
            </div>
            {showProgress && (
              <div className="software-update-progress">
                <div className="software-update-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100}
                  aria-valuenow={percent} aria-label={phase ? progressLabels[phase] : "Update progress"}>
                  <span style={{ width: `${Math.min(100, Math.max(4, percent))}%` }} />
                </div>
                <div className="software-update-progress-text">
                  {phase === "downloading" && info.download
                    ? `${Math.round((info.download.downloaded / info.download.total) * 100)}% of ${Math.round(info.download.total / 1048576)} MB downloaded`
                    : `${percent}%`}
                </div>
              </div>
            )}
            {autoInstall?.installAt && installAt && (
              <div role="status">
                {autoInstall.paused
                  ? `Automatic install of v${autoInstall.version} is paused. It is due at ${installAt.toLocaleString()}.`
                  : remaining > 0
                    ? `V${autoInstall.version} downloads now and installs automatically at ${installAt.toLocaleTimeString()} (in ${formatRemaining(remaining)}). Press Install update to do it now.`
                    : `V${autoInstall.version} is ready and installs at the next maintenance run. Press Install update to do it now.`}
              </div>
            )}
            {schedule?.supported ? (
              <>
                <div className="field">
                  <label htmlFor="school-update-interval">Automatic check interval</label>
                  <div className="software-update-interval-actions">
                    <select
                      id="school-update-interval"
                      className={inputClass}
                      value={minutes}
                      disabled={saving}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        if (isUpdateInterval(value)) setSelected(value);
                        setSaveMessage("");
                      }}
                    >
                      {updateIntervals.map((interval) => (
                        <option key={interval} value={interval}>Every {interval} minutes</option>
                      ))}
                    </select>
                    <button type="button" className="btn-dark" disabled={saving || checking || minutes === schedule.intervalMinutes} onClick={saveInterval}>
                      {saving ? "Saving..." : "Save interval"}
                    </button>
                  </div>
                </div>
                {saveMessage && <div role="status">{saveMessage}</div>}
                {schedule.result === "paused" && <div>Automatic updates are paused on this server.</div>}
                {schedule.result === "retry" && <div>The last automatic attempt failed. The server will retry at its next maintenance run.</div>}
                {schedule.checkedAt && <div>Last server attempt: {new Date(schedule.checkedAt).toLocaleString()}</div>}
                {nextCheck && (
                  <div>
                    {schedule.overdue
                      ? updateInProgress ? "Scheduled check time" : "Check overdue since"
                      : schedule.hasTaskTime ? "Next scheduled check" : "Estimated check due"}: {nextCheck.toLocaleString()}
                  </div>
                )}
              </>
            ) : (
              <div>This server&apos;s updater checks on its own schedule. Interval controls appear after the server&apos;s Windows updater is upgraded.</div>
            )}
            <div>
              For a local package, open <strong>Start &rarr; Sabaq School Server &rarr; Install Update from Folder</strong> on the Windows server.
            </div>
          </>
        )}
        <div className="software-update-actions">
          <button type="button" className="btn-ghost" onClick={check} disabled={checking || saving || installing}>
            <RefreshCw size={16} aria-hidden="true" />
            {checking ? "Checking..." : "Check for updates"}
          </button>
          {canInstall && (
            <button type="button" className="btn-dark" onClick={requestUpdateNow}
              disabled={installing || checking || saving || updateInProgress || requestedInstall}>
              <Download size={16} aria-hidden="true" />
              {installing ? "Requesting..." : (updateInProgress || requestedInstall) ? "Installing..." : `Install update v${info.latestVersion}`}
            </button>
          )}
          {(canInstall || autoInstall?.paused) && (
            <button type="button" className="btn-ghost" onClick={() => setAutoPause(!autoInstall?.paused)}
              disabled={pausing || checking || saving || installing}>
              {autoInstall?.paused
                ? <><Play size={16} aria-hidden="true" /> Resume automatic update</>
                : <><Pause size={16} aria-hidden="true" /> Pause automatic update</>}
            </button>
          )}
        </div>
        <div role="status">{describeCheck(info)}</div>
        {pauseMessage && <div role="status">{pauseMessage}</div>}
        {info.progress?.message && (phase === "failed" || phase === "retry") && (
          <div role="alert" className="alert err">
            {info.progress.failedPhase ? `Failed at: ${progressLabels[info.progress.failedPhase]}. ` : ""}
            {info.progress.message}
          </div>
        )}
        {canInstall && !autoInstall?.installAt && (
          <div className="muted">
            The server downloads v{info.latestVersion} at its next automatic check
            {nextCheck ? ` (about ${nextCheck.toLocaleTimeString()})` : ""} and installs it 10 minutes later
            unless you press Install update.
          </div>
        )}
        {canInstall && !updateInProgress && (
          <div className="muted">
            The server backs up the database, installs v{info.latestVersion}, restarts and checks it is healthy.
            If the new version fails to start, it returns to v{info.installedVersion}.
          </div>
        )}
        {updateMessage && <div role="status">{updateMessage}</div>}
        {info.installedVersion && (
          <div className="stack">
            <strong>Rollback</strong>
            {!info.rollback ? (
              <div>Manual rollback requires the Windows maintenance runtime from this signed release.</div>
            ) : (
              <>
                {info.rollback.previous ? (
                  <div>
                    <button type="button" className="btn-ghost" onClick={requestRollback}
                      disabled={requestingRollback || !!pendingRollback}>
                      <RotateCcw size={16} aria-hidden="true" /> Roll back to v{info.rollback.previous}
                    </button>
                  </div>
                ) : <div>No previous working release is available.</div>}
                {info.rollback.held && <div>Automatic updates will resume with a release newer than v{info.rollback.held}.</div>}
                <div role="status">
                  {pendingRollback ? "Rollback queued or running. The server may restart." :
                    info.rollback.result === "failed" ? "Rollback did not complete. Check the server maintenance log." : rollbackMessage}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}

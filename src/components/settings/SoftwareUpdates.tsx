"use client";

import { useEffect, useState } from "react";
import { RefreshCw, RotateCcw } from "lucide-react";
import { Panel, inputClass } from "@/components/ui";
import { isUpdateInterval, updateIntervals, type UpdateInterval, type UpdatePhase } from "@/lib/software-updates";

type Schedule = {
  intervalMinutes: UpdateInterval;
  supported: boolean;
  hasTaskTime?: boolean;
  overdue?: boolean;
  result: "checked" | "paused" | "retry" | null;
  checkedAt: string | null;
  nextCheckAt: string | null;
};

type UpdateInfo = {
  installedVersion: string | null;
  schedule: Schedule | null;
  rollback?: { previous: string | null; held: string | null; result?: string; pending: boolean } | null;
  progress?: { phase: UpdatePhase; version: string | null; changedAt: string } | null;
  latestVersion?: string;
  status?: "no-release" | "no-package" | "published" | "available" | "current" | "unavailable" | "rate-limited";
};

const progressLabels: Record<UpdatePhase, string> = {
  idle: "Waiting for the next scheduled check",
  checking: "Checking for updates",
  downloading: "Downloading the update",
  verifying: "Verifying the signed package",
  preparing: "Preparing the release",
  "backing-up": "Creating the pre-update backup",
  restarting: "Restarting and checking the server",
  installed: "Update installed",
  retry: "The update check could not complete; the server will retry",
  failed: "The update failed; the previous version stays active",
  paused: "Automatic updates are paused",
  held: "This release is on hold after rollback",
};

const activeUpdatePhases = new Set<UpdatePhase>([
  "checking", "downloading", "verifying", "preparing", "backing-up", "restarting",
]);

function describeCheck(info: UpdateInfo) {
  switch (info.status) {
    case "no-release": return "No GitHub release has been published yet.";
    case "no-package": return "The latest GitHub release has no compatible Windows update package.";
    case "published": return `GitHub has published version ${info.latestVersion}.`;
    case "available": return `Version ${info.latestVersion} is available. The Windows server checks for and installs eligible updates automatically.`;
    case "current": return "No newer Windows update is available.";
    case "rate-limited": return "GitHub is temporarily limiting update checks. The server will retry.";
    case "unavailable": return "GitHub could not be reached. Try again when the server is online.";
    default: return "";
  }
}

export function SoftwareUpdates() {
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [checking, setChecking] = useState(false);
  const [selected, setSelected] = useState<UpdateInterval | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [requestingRollback, setRequestingRollback] = useState(false);
  const [rollbackMessage, setRollbackMessage] = useState("");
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

  if (!info) return null;
  const schedule = info.schedule;
  const minutes = selected ?? schedule?.intervalMinutes ?? 60;
  const nextCheck = schedule?.nextCheckAt ? new Date(schedule.nextCheckAt) : null;
  const updateInProgress = !!info.progress && activeUpdatePhases.has(info.progress.phase);

  async function check() {
    setChecking(true);
    try {
      const response = await fetch("/api/settings/software-updates?check=1", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Update check failed");
      setInfo(await response.json());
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
                      {saving ? "Saving…" : "Save interval"}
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
              <div>The current Windows updater checks every 60 minutes. Interval controls appear after the Windows updater is upgraded.</div>
            )}
            <div>
              For a local package, open <strong>Start → Sabaq School Server → Install Update from Folder</strong> on the Windows server.
            </div>
          </>
        )}
        <div>
          <button type="button" className="btn-ghost" onClick={check} disabled={checking || saving}>
            <RefreshCw size={16} aria-hidden="true" />
            {checking ? "Checking…" : "Check for updates"}
          </button>
        </div>
        <div role="status">{describeCheck(info)}</div>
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

"use client";

import { useEffect, useState } from "react";
import { Cloud, HardDrive, Archive } from "lucide-react";
import { Panel, inputClass } from "@/components/ui";

type BackupStatus = {
  supported: boolean;
  schedule: string;
  googleDrive: boolean;
  driveConfigured: boolean;
  driveMode: string | null;
  localResult: string;
  driveResult: string;
  lastLocalAt: string | null;
  lastDriveAt: string | null;
  pcCopyPath: string | null;
  pcCopyResult: string;
  lastPcCopyAt: string | null;
  pending: boolean;
};

export function SchoolBackups() {
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [schedule, setSchedule] = useState<string | null>(null);
  const [drive, setDrive] = useState<boolean | null>(null);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const pending = status?.pending || status?.localResult === "running" || status?.driveResult === "running" || status?.pcCopyResult === "running";

  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => fetch("/api/settings/backups", { signal: controller.signal })
      .then(async (response) => {
        if (response.ok) setStatus(await response.json());
      })
      .catch(() => undefined);
    void refresh();
    const timer = window.setInterval(refresh, pending ? 5000 : 30_000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [pending]);

  if (!status) return null;
  const selectedSchedule = schedule ?? status.schedule;
  const selectedDrive = drive ?? status.googleDrive;

  async function submit(method: "POST" | "PUT") {
    setWorking(true);
    setMessage("");
    try {
      const response = await fetch("/api/settings/backups", method === "PUT" ? {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schedule: selectedSchedule, googleDrive: selectedDrive }),
      } : { method });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not complete the backup request.");
      setStatus(result);
      if (method === "PUT") {
        setSchedule(null);
        setDrive(null);
      }
      setMessage(method === "PUT" ? "Backup settings saved." : "Backup queued for the next maintenance run.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not complete the backup request.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <Panel title="Backups" exportable={false}>
      {!status.supported ? (
        <p>The Windows backup runtime must be installed on the server before these controls are available.</p>
      ) : (
        <div className="stack">
          <div className="form-grid">
            <section>
              <strong><HardDrive size={16} aria-hidden="true" /> This PC</strong>
              <p>Verified copies are kept on the Windows server in <code>%ProgramData%\SabaqSchoolServer\backups</code>.</p>
              {status.lastLocalAt && <p>Last saved: {new Date(status.lastLocalAt).toLocaleString()}</p>}
              {status.localResult === "failed" && <p>The last PC backup failed. Earlier copies remain available.</p>}
              <p>Second drive or USB: {status.pcCopyPath ? <code>{status.pcCopyPath}</code> : "No folder selected"}</p>
              {status.lastPcCopyAt && <p>Last verified copy: {new Date(status.lastPcCopyAt).toLocaleString()}</p>}
              {status.pcCopyResult === "retry" && <p>Reconnect the configured drive or check its free space. The C: copy is retained.</p>}
              {status.pcCopyResult === "running" && <p>Writing and verifying the encrypted second-drive copy…</p>}
              <details>
                <summary>{status.pcCopyPath ? "Change backup folder" : "Choose backup drive or folder"}</summary>
                <p>On the Windows server, run the active release’s signed <code>Connect-PCBackup.ps1</code> helper as Administrator to open the folder picker. Choose a different local drive from Windows and keep the recovery passphrase off this PC.</p>
              </details>
            </section>
            <section>
              <strong><Cloud size={16} aria-hidden="true" /> Google Drive</strong>
              <p>Optional encrypted copy. A Drive failure does not affect the PC copy.</p>
              {!status.driveConfigured && <p>Use the Windows release’s Connect Drive Mirror setup to select a school Google Drive folder.</p>}
              {status.driveMode === "mirror" && <p>Google Drive for desktop syncs this folder. Check its taskbar icon for upload completion.</p>}
              <label>
                <input type="checkbox" checked={selectedDrive} disabled={working || (!status.driveConfigured && !selectedDrive)}
                  onChange={(event) => { setDrive(event.target.checked); setMessage(""); }} />{" "}
                Send a copy to Google Drive
              </label>
              {status.lastDriveAt && <p>{status.driveMode === "mirror" ? "Last encrypted copy saved" : "Last verified"}: {new Date(status.lastDriveAt).toLocaleString()}</p>}
              {status.driveResult === "retry" && <p>Upload will retry when Drive is available.</p>}
              {status.driveResult === "running" && <p>Uploading encrypted backup…</p>}
            </section>
          </div>
          <div className="field">
            <label htmlFor="school-backup-schedule">Automatic backup schedule</label>
            <div className="software-update-interval-actions">
              <select id="school-backup-schedule" className={inputClass} value={selectedSchedule} disabled={working}
                onChange={(event) => { setSchedule(event.target.value); setMessage(""); }}>
                <option value="off">Off</option>
                <option value="daily">Daily at 2:00 AM</option>
                <option value="weekly">Sundays at 2:00 AM</option>
              </select>
              <button type="button" className="btn-dark" disabled={working || (selectedSchedule === status.schedule && selectedDrive === status.googleDrive)}
                onClick={() => void submit("PUT")}>Save backup settings</button>
            </div>
          </div>
          <div>
            <button type="button" className="btn-ghost" disabled={working || !!pending} onClick={() => void submit("POST")}>
              <Archive size={16} aria-hidden="true" /> {pending ? "Backup in progress…" : "Back up now"}
            </button>
          </div>
          <p>Creating a full server backup briefly pauses the website. A queued request normally starts within five minutes.</p>
          <div role="status">{message}</div>
        </div>
      )}
    </Panel>
  );
}

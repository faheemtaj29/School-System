export const updateIntervals = [5, 15, 30, 60, 120] as const;

export type UpdateInterval = (typeof updateIntervals)[number];

export function isUpdateInterval(value: unknown): value is UpdateInterval {
  return updateIntervals.some((interval) => interval === value);
}

export const updatePhases = [
  "idle", "checking", "downloading", "waiting", "verifying", "preparing", "migrating", "backing-up",
  "restarting", "installed", "retry", "failed", "paused", "held",
] as const;

export type UpdatePhase = (typeof updatePhases)[number];

// How long an admin has to review an available update before the server installs it on its own.
export const autoInstallMinutes = 10;

export const autoUpdatePauseFile = "auto-update-pause.txt";

export function formatRemaining(milliseconds: number) {
  const total = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    return `${hours}h ${minutes % 60}m`;
  }
  return minutes > 0 ? `${minutes}m ${String(seconds).padStart(2, "0")}s` : `${seconds}s`;
}

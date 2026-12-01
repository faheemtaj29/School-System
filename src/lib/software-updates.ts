export const updateIntervals = [15, 30, 60, 120] as const;

export type UpdateInterval = (typeof updateIntervals)[number];

export function isUpdateInterval(value: unknown): value is UpdateInterval {
  return updateIntervals.some((interval) => interval === value);
}

export const updatePhases = [
  "idle", "checking", "downloading", "verifying", "preparing", "backing-up",
  "restarting", "installed", "retry", "failed", "paused", "held",
] as const;

export type UpdatePhase = (typeof updatePhases)[number];

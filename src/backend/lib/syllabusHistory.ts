/**
 * Syllabus revision history rules, shared by the academics service and tests.
 *
 * Every save keeps the *previous* syllabus as a revision so a teacher can
 * compare and restore an earlier plan. The newest snapshot is the live
 * document; revisions are capped so a long-lived syllabus cannot grow without
 * bound. This module is pure (no database access) so it is safe to unit test.
 */

export type SyllabusRevisionAction = "save" | "publish" | "restore";

export type SyllabusSnapshot = {
  title?: string;
  totalWeeks?: number;
  units?: unknown[];
  notes?: string;
  published?: boolean;
};

export type SyllabusRevisionLike = {
  changedAt?: Date | string;
  changedBy?: unknown;
  action?: string;
  snapshot?: SyllabusSnapshot;
};

export type SyllabusRevision = {
  changedAt: Date;
  changedBy?: unknown;
  action: SyllabusRevisionAction;
  snapshot: SyllabusSnapshot;
};

export type SyllabusRevisionSummary = {
  index: number;
  changedAt: string;
  action: string;
  title: string;
  units: number;
  totalWeeks: number;
  published: boolean;
};

/** Keep the most recent 25 versions — enough to recover a mistaken edit. */
export const SYLLABUS_REVISION_LIMIT = 25;

function isoOrEmpty(value: Date | string | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function copySnapshot(snapshot: SyllabusSnapshot | undefined): SyllabusSnapshot {
  if (!snapshot) return {};
  return {
    title: snapshot.title,
    totalWeeks: snapshot.totalWeeks,
    units: Array.isArray(snapshot.units) ? snapshot.units : [],
    notes: snapshot.notes,
    published: Boolean(snapshot.published),
  };
}

/**
 * Append the state that is about to be replaced, then trim to the newest
 * revisions. The returned array is always the value to persist on the document.
 */
export function appendSyllabusRevision(
  revisions: SyllabusRevisionLike[] | undefined,
  snapshot: SyllabusSnapshot,
  options: { action?: SyllabusRevisionAction; changedAt?: Date; changedBy?: unknown } = {},
): SyllabusRevision[] {
  const entry: SyllabusRevision = {
    changedAt: options.changedAt ?? new Date(),
    changedBy: options.changedBy,
    action: options.action ?? "save",
    snapshot: copySnapshot(snapshot),
  };
  const history = [...(revisions ?? []), entry];
  return history.slice(-SYLLABUS_REVISION_LIMIT) as SyllabusRevision[];
}

/** A compact row for the history list: no full unit bodies are sent to the browser. */
export function summariseSyllabusRevision(
  revision: SyllabusRevisionLike | undefined,
  index: number,
): SyllabusRevisionSummary {
  const snapshot = revision?.snapshot ?? {};
  return {
    index,
    changedAt: isoOrEmpty(revision?.changedAt),
    action: String(revision?.action || "save"),
    title: String(snapshot.title || "Syllabus"),
    units: Array.isArray(snapshot.units) ? snapshot.units.length : 0,
    totalWeeks: Number(snapshot.totalWeeks) || 0,
    published: Boolean(snapshot.published),
  };
}

/**
 * An academic year is stored as `YYYY-YY` (for example `2026-27`). Invalid or
 * missing selections fall back to the current year instead of producing an
 * empty syllabus list.
 */
export function normaliseAcademicYear(value: unknown, current: string): string {
  const text = String(value ?? "").trim();
  if (!/^\d{4}-\d{2}$/.test(text)) return current;
  const start = Number(text.slice(0, 4));
  const end = Number(text.slice(5, 7));
  if (end !== (start + 1) % 100) return current;
  return text;
}

/** Return only the fields a restore is allowed to overwrite. */
export function restorableSyllabusFields(snapshot: SyllabusSnapshot | undefined): SyllabusSnapshot | null {
  if (!snapshot) return null;
  const units = Array.isArray(snapshot.units) ? snapshot.units : [];
  if (!units.length) return null;
  return copySnapshot(snapshot);
}

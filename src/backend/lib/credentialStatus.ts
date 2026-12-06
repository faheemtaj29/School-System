/**
 * One rule for course credentials, shared by the learner screens and tests.
 *
 * A course credential is issued only when the learner either completed the
 * enrollment or reached the course's minimum progress. An issued credential is
 * always reported as issued, even if the course minimum changes later.
 */
export type CredentialType = "none" | "certificate" | "diploma";

export type CredentialCourseFacts = {
  credentialType?: CredentialType | null;
  minimumProgressPercent?: number | null;
  level?: string | null;
};

export type CredentialEnrollmentFacts = {
  status: string;
  progress?: number | null;
};

export type CredentialStatus = {
  type: CredentialType;
  issued: boolean;
  eligible: boolean;
  /** Progress already recorded, clamped to 0–100. */
  percent: number;
  /** The course's completion threshold, clamped to 0–100. */
  minimum: number;
  /** Percentage points still needed (0 when eligible). */
  remainingPercent: number;
  /** Human-readable state used by the UI. */
  state: "none" | "issued" | "ready" | "in-progress";
};

const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

export function credentialStatus(
  course: CredentialCourseFacts,
  enrollment: CredentialEnrollmentFacts,
  issued = false,
): CredentialStatus {
  const type: CredentialType = course.credentialType === "certificate" || course.credentialType === "diploma"
    ? course.credentialType
    : "none";
  const percent = clamp(Number(enrollment.progress) || 0);
  const minimum = clamp(Number(course.minimumProgressPercent ?? 100));
  if (type === "none") {
    return { type, issued, eligible: issued, percent, minimum, remainingPercent: 0, state: issued ? "issued" : "none" };
  }
  const eligible = issued || enrollment.status === "completed" || percent >= minimum;
  return {
    type,
    issued,
    eligible,
    percent,
    minimum,
    remainingPercent: eligible ? 0 : Math.max(0, minimum - percent),
    state: issued ? "issued" : eligible ? "ready" : "in-progress",
  };
}

"use client";

export type LearnerType = "school" | "external" | null;

const roleLabel = (role: string, learnerType: LearnerType) => {
  if (role === "admin") return "Administrator";
  if (role === "teacher") return "Teacher";
  if (role === "parent") return "Parent";
  if (role === "student") return learnerType === "external" ? "External learner" : "School student";
  return role ? role.charAt(0).toUpperCase() + role.slice(1) : "Signed in";
};

const roleTone = (role: string, learnerType: LearnerType) => {
  if (role === "admin") return "admin";
  if (role === "teacher") return "teacher";
  if (role === "parent") return "parent";
  return learnerType === "external" ? "external" : "student";
};

const roleHelp = (role: string, learnerType: LearnerType) => {
  if (role === "admin") return "Manage courses, content, learners and credentials for the whole school.";
  if (role === "teacher") return "Your assigned courses and the content you upload for them.";
  if (role === "parent") return "Read-only view of your linked children’s courses and certificates.";
  if (role === "student") {
    return learnerType === "external"
      ? "Short course / diploma dashboard — only your enrolled course, progress and certificate."
      : "Your school courses, live classes, materials and certificates.";
  }
  return "Your learning workspace.";
};

function initialsOf(name: string, fallback: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return fallback.slice(0, 1).toUpperCase();
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/**
 * Shows exactly who is signed in and which learning view they are in. The same
 * component is used by Distance Learning and the Student/Parent portal so the
 * wording never drifts between screens.
 */
export function IdentityBar({
  role,
  name,
  learnerType = null,
  admissionNo,
  detail,
  verb = "Signed in as",
}: {
  role: string;
  name?: string;
  learnerType?: LearnerType;
  admissionNo?: string;
  detail?: string;
  verb?: string;
}) {
  const label = roleLabel(role, learnerType);
  const tone = roleTone(role, learnerType);
  return (
    <section className="who-bar" aria-label="Signed-in account">
      <span className="who-avatar" aria-hidden="true">{initialsOf(name || "", label)}</span>
      <div className="who-main">
        <span className="who-kicker">{verb}</span>
        <div className="who-line">
          <strong>{name?.trim() || label}</strong>
          <span className={`who-chip who-${tone}`}>{label}</span>
          {admissionNo ? <span className="who-meta">{admissionNo}</span> : null}
          {detail ? <span className="who-meta">{detail}</span> : null}
        </div>
        <p className="who-help">{roleHelp(role, learnerType)}</p>
      </div>
    </section>
  );
}

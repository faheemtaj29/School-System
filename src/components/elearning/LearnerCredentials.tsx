"use client";

import { EmptyState, Panel, StatusBadge } from "@/components/ui";
import { fullName, prettyDate } from "@/lib/types";
import { credentialStatus, type CredentialType } from "@/backend/lib/credentialStatus";

type Person = { _id: string; firstName: string; lastName: string; admissionNo?: string };
type CourseRef = {
  _id: string;
  code: string;
  title: string;
  level?: string;
  credentialType?: CredentialType;
  minimumProgressPercent?: number;
} | string;
type Enrollment = {
  _id: string;
  courseId: CourseRef;
  studentId: Person | string;
  status: string;
  progress: number;
};
type Diploma = {
  _id: string;
  courseId: CourseRef;
  studentId: Person | string;
  credentialType?: "certificate" | "diploma";
  title: string;
  diplomaNo: string;
  issueDate: string;
  grade?: string;
  status: string;
};

const idOf = (value: { _id: string } | string | null | undefined) =>
  !value ? "" : typeof value === "string" ? value : value._id;

const courseOf = (value: CourseRef) => (typeof value === "string" ? null : value);

const personName = (value: Person | string) =>
  typeof value === "string" ? "Linked learner" : fullName(value);

/**
 * Learner-facing certificate/diploma view. It reuses the same enrollment and
 * diploma records as the staff table, but shows what a learner actually needs:
 * progress toward the credential, whether it is ready, and the issued document.
 */
export function LearnerCredentials({
  courses,
  enrollments,
  diplomas,
  showStudent = false,
}: {
  courses: { _id: string; code: string; title: string; level?: string; credentialType?: CredentialType; minimumProgressPercent?: number }[];
  enrollments: Enrollment[];
  diplomas: Diploma[];
  showStudent?: boolean;
}) {
  const courseById = new Map(courses.map((course) => [course._id, course]));
  const issued = diplomas.filter((diploma) => diploma.status === "issued");
  const rows = enrollments
    .map((enrollment) => {
      const course = courseById.get(idOf(enrollment.courseId)) || courseOf(enrollment.courseId);
      if (!course) return null;
      const diploma = issued.find(
        (item) => idOf(item.courseId) === idOf(enrollment.courseId) && idOf(item.studentId) === idOf(enrollment.studentId),
      );
      const status = credentialStatus(course, enrollment, Boolean(diploma));
      if (status.type === "none" && !diploma) return null;
      return { enrollment, course, diploma, status };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .sort((a, b) => {
      const rank = (state: string) => (state === "issued" ? 0 : state === "ready" ? 1 : 2);
      return rank(a.status.state) - rank(b.status.state) || a.course.title.localeCompare(b.course.title);
    });

  const readyCount = rows.filter((row) => row.status.state === "issued" || row.status.state === "ready").length;

  return (
    <Panel
      title="My Certificates & Diplomas"
      meta={`${issued.length} ISSUED · ${readyCount} READY`}
    >
      {!rows.length ? (
        <EmptyState message="No certificate or diploma course on your enrollment yet. Your course page will show progress toward the credential." />
      ) : (
        <>
          <p className="sub" style={{ marginTop: 0 }}>
            A credential is issued after the course requirement is complete. The office issues the final document; it appears here with its number.
          </p>
          <div className="cred-grid">
            {rows.map(({ enrollment, course, diploma, status }) => (
              <article key={enrollment._id} className={`cred-card ${status.state}`}>
                <div className="cred-head">
                  <div>
                    <small>{course.code} · {course.level || status.type}</small>
                    <h4>{course.title}</h4>
                    {showStudent ? <p className="cred-student">{personName(enrollment.studentId)}</p> : null}
                  </div>
                  <StatusBadge
                    status={
                      status.state === "issued"
                        ? "completed"
                        : status.state === "ready"
                          ? "active"
                          : "pending"
                    }
                  />
                </div>

                <div className="cred-progress-label">
                  <span>{status.percent}% complete</span>
                  <span>Requirement {status.minimum}%</span>
                </div>
                <div className="progress"><i style={{ width: `${status.percent}%` }} /></div>

                {status.state === "issued" && diploma ? (
                  <div className="cred-issued">
                    <p>
                      <strong>{diploma.title}</strong>
                      <span>No. {diploma.diplomaNo} · issued {prettyDate(diploma.issueDate)}{diploma.grade ? ` · grade ${diploma.grade}` : ""}</span>
                    </p>
                    <a className="btn-dark" href={`/print/diploma?id=${encodeURIComponent(diploma._id)}`} target="_blank" rel="noreferrer">
                      Print certificate
                    </a>
                  </div>
                ) : status.state === "ready" ? (
                  <p className="cred-note ready">Requirements complete — the school office can issue your {status.type}.</p>
                ) : (
                  <p className="cred-note">
                    {status.remainingPercent}% more required. Keep going — your progress is saved.
                  </p>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </Panel>
  );
}

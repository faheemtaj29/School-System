"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState, StatusBadge } from "@/components/ui";
import { formatNumber } from "@/lib/types";
import { CourseProgressPanel } from "@/components/elearning/CourseProgressPanel";
import { credentialStatus } from "@/backend/lib/credentialStatus";

type Person = { _id: string; firstName: string; lastName: string; admissionNo?: string; learnerType?: "school" | "external" };
type CourseRef = {
  _id: string;
  code: string;
  title: string;
  fee?: number;
  level?: string;
  mode?: string;
  thumbnail?: string;
  credentialType?: "none" | "certificate" | "diploma";
  minimumProgressPercent?: number;
} | string;
type Enrollment = {
  _id: string;
  courseId: CourseRef;
  studentId: Person | string;
  status: "pending" | "active" | "completed" | "dropped";
  progress: number;
  feePaid: number;
  enrolledAt?: string;
};

function idOf(value: CourseRef | Person | string) {
  return typeof value === "string" ? value : value._id;
}

function courseOf(enrollment: Enrollment) {
  return typeof enrollment.courseId === "string" ? null : enrollment.courseId;
}

export function MyCourses({
  learnerId,
  student,
  showBrowse = true,
  external = false,
}: {
  learnerId: string;
  student: boolean;
  showBrowse?: boolean;
  external?: boolean;
}) {
  const router = useRouter();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/elearning?kind=enrollment", { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Your courses could not be loaded.");
        const rows = (result.enrollments || []) as Enrollment[];
        setEnrollments(rows.filter((item) => idOf(item.studentId) === learnerId && item.status !== "dropped"));
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Your courses could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [learnerId]);

  const selectedEnrollment = useMemo(
    () => enrollments.find((enrollment) => enrollment._id === selectedId) || null,
    [enrollments, selectedId],
  );
  const activeCount = enrollments.filter((item) => item.status === "active" || item.status === "completed").length;

  const updateSelectedProgress = useCallback((progress: { progress: { percent: number } }) => {
    setEnrollments((current) => current.map((item) => item._id === selectedId
      ? { ...item, progress: progress.progress.percent }
      : item));
  }, [selectedId]);

  return (
    <section className="portal-course-section" aria-labelledby="portal-course-heading">
      <div className="section-heading">
        <div>
          <h3 id="portal-course-heading">{external ? "My Course" : student ? "My Courses" : "Courses for selected learner"}</h3>
          <p className="sub">
            {external
              ? "Your short course or diploma — lessons, progress and certificate in one place."
              : "Continue from your saved place. Required activities and completion status are saved to the enrollment."}
          </p>
        </div>
        <span className="nb-meta">{activeCount} ENROLLED</span>
      </div>
      {error ? <div role="alert" className="alert err">{error}</div> : null}
      {loading ? <p role="status">Loading enrolled courses…</p> : !enrollments.length ? (
        <EmptyState
          message={
            external
              ? "Your course will appear here once the office enrolls you. Contact the school if you have already paid."
              : "No course enrollments yet. Browse the course catalogue to join an available course."
          }
        />
      ) : (
        <div className="my-course-grid">
          {enrollments.map((enrollment) => {
            const course = courseOf(enrollment);
            const due = Math.max(0, (course?.fee || 0) - enrollment.feePaid);
            const isOpen = selectedId === enrollment._id;
            const cred = course ? credentialStatus(course, enrollment) : null;
            return (
              <article className={`my-course-card${isOpen ? " selected" : ""}${external ? " my-course-card-focus" : ""}`} key={enrollment._id}>
                <div className="my-course-cover" aria-hidden="true">
                  {course?.thumbnail ? <span style={{ backgroundImage: `linear-gradient(180deg, transparent, rgba(10,31,49,.55)), url("${course.thumbnail}")` }} /> : <span className="my-course-cover-placeholder">S</span>}
                </div>
                <div className="my-course-card-body">
                  <div className="my-course-card-heading">
                    <div>
                      <div className="my-course-code">{course?.code || "DISTANCE COURSE"}</div>
                      <h3>{course?.title || "Course"}</h3>
                      <div className="my-course-tags">
                        {course?.level ? <span className="my-course-tag">{course.level}</span> : null}
                        {cred && cred.type !== "none" ? <span className="my-course-tag my-course-tag-cred">{cred.type}</span> : null}
                      </div>
                    </div>
                    <StatusBadge status={enrollment.status === "pending" ? "pending" : enrollment.status === "completed" ? "completed" : "active"} />
                  </div>
                  {enrollment.status === "pending" ? (
                    <p className="my-course-message">
                      {due > 0
                        ? `Amount due: ${formatNumber(due)}. Course access starts after the office confirms payment.`
                        : "Your enrollment is waiting for office approval."}
                    </p>
                  ) : (
                    <>
                      <div className="my-course-progress-label"><span>{enrollment.progress || 0}% complete</span><span>{course?.level || ""}</span></div>
                      <div className="progress"><i style={{ width: `${Math.min(100, enrollment.progress || 0)}%` }} /></div>
                      {cred && cred.type !== "none" ? (
                        <p className={`my-course-cred ${cred.state}`}>
                          {cred.issued
                            ? `${cred.type === "diploma" ? "Diploma" : "Certificate"} issued`
                            : cred.eligible
                              ? `${cred.type === "diploma" ? "Diploma" : "Certificate"} requirements complete`
                              : `${cred.remainingPercent}% more to reach the ${cred.minimum}% ${cred.type} requirement`}
                        </p>
                      ) : null}
                    </>
                  )}
                  <div className="my-course-card-actions">
                    {enrollment.status === "active" || enrollment.status === "completed" ? (
                      <button type="button" className="btn-primary" onClick={() => setSelectedId(isOpen ? "" : enrollment._id)}>
                        {isOpen ? "Close course" : enrollment.progress ? "Continue" : "Start course"}
                      </button>
                    ) : null}
                    {student && showBrowse ? <Link className="link-btn" href="/distance-learning?tab=catalogue">Browse courses</Link> : null}
                    {student ? <Link className="link-btn" href="/distance-learning?tab=diplomas">My certificate</Link> : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {selectedEnrollment ? (
        <div className="my-course-learning">
          <CourseProgressPanel
            key={selectedEnrollment._id}
            enrollmentId={selectedEnrollment._id}
            onProgress={updateSelectedProgress}
            onStartQuiz={(quizId) => router.push(`/distance-learning?tab=quizzes&quiz=${encodeURIComponent(quizId)}`)}
          />
          {selectedEnrollment.status === "completed" ? (
            <p className="my-course-certificate">
              Course complete? Check your issued awards in <Link href="/distance-learning?tab=diplomas">My certificates</Link>.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

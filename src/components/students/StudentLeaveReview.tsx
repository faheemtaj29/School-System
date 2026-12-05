"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyState, PaginationControls, Panel, StatusBadge, usePaginatedList } from "@/components/ui";
import { prettyDate } from "@/lib/types";

type StudentLeave = {
  _id: string;
  studentId: { firstName: string; lastName: string; admissionNo: string; classId?: { name: string; section?: string } } | string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  days: number;
  reason?: string;
  status: string;
};

export function StudentLeaveReview() {
  const [studentLeaves, setStudentLeaves] = useState<StudentLeave[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState("");
  const [notice, setNotice] = useState("");
  const studentLeavePagination = usePaginatedList(studentLeaves);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/student-leaves", { signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load student leave requests.");
      if (!signal?.aborted) {
        setStudentLeaves(data.leaves || []);
        setError("");
      }
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : "Could not load student leave requests.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function setStudentLeaveStatus(id: string, status: "approved" | "rejected") {
    setUpdating(id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/student-leaves/" + encodeURIComponent(id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update student leave.");
      setStudentLeaves(leaves => leaves.map(leave => leave._id === id ? { ...leave, status } : leave));
      setNotice(status === "approved"
        ? "Leave approved. Save any unsaved marks, then reopen Roll Call to see the approved leave."
        : "Leave rejected.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update student leave.");
    } finally {
      setUpdating("");
    }
  }

  return (
    <section id="student-leave" aria-label="Student leave">
        <Panel title="Student Leave Requests" meta={`${studentLeaves.length} RECORDS`}>
          {error ? <div className="alert err" role="alert">{error}</div> : null}
          {notice ? <p role="status">{notice}</p> : null}
          {loading ? <p role="status">Loading student leave requests…</p> : null}
          {!loading && !error && !studentLeaves.length ? <EmptyState message="No student leave requests." /> : studentLeaves.length ? (
            <>
              <div className="table-scroll">
                <table className="reg">
                  <thead><tr><th>Student</th><th>Class</th><th>Type</th><th>From → To</th><th className="right">Days</th><th>Reason</th><th className="right">Status / Actions</th></tr></thead>
                  <tbody>{studentLeavePagination.pageItems.map((leave) => {
                    const student = typeof leave.studentId === "object" ? leave.studentId : null;
                    return (
                      <tr key={leave._id}>
                        <td>{student ? `${student.firstName} ${student.lastName} · ${student.admissionNo}` : "—"}</td>
                        <td>{student?.classId ? `${student.classId.name}${student.classId.section ? `-${student.classId.section}` : ""}` : "—"}</td>
                        <td style={{ textTransform: "capitalize" }}>{leave.leaveType}</td>
                        <td>{prettyDate(leave.fromDate)} → {prettyDate(leave.toDate)}</td>
                        <td className="num">{leave.days}</td>
                        <td>{leave.reason || "—"}</td>
                        <td>
                          <div className="row-actions">
                            <StatusBadge status={leave.status} />
                            {leave.status === "pending" ? (
                              <>
                                <button type="button" className="link-btn" disabled={Boolean(updating)} onClick={() => void setStudentLeaveStatus(leave._id, "approved")}>Approve</button>
                                <button type="button" className="link-btn danger" disabled={Boolean(updating)} onClick={() => void setStudentLeaveStatus(leave._id, "rejected")}>Reject</button>
                              </>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
              <PaginationControls page={studentLeavePagination.page} pageSize={studentLeavePagination.pageSize} total={studentLeaves.length} pageCount={studentLeavePagination.pageCount} onPageChange={studentLeavePagination.setPage} onPageSizeChange={studentLeavePagination.setPageSize} />
            </>
          ) : null}
        </Panel>
    </section>
  );
}

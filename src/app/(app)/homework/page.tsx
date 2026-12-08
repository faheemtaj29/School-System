"use client";

import { SyllabusTopics } from "@/components/SyllabusTopics";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EmptyState, Field, Hero, ModalForm, Panel, StatusBadge, inputClass } from "@/components/ui";
import { printSection } from "@/lib/print";
import { ClassItem, prettyDate, toDateInput } from "@/lib/types";

type Entry = {
  _id: string;
  kind: "homework" | "diary";
  title: string;
  details?: string;
  assignedDate: string;
  dueDate?: string | null;
  createdBy?: string;
  createdByName?: string;
  classId?: { _id: string; name: string; section: string } | null;
  subjectId?: { _id: string; name: string } | null;
  courseId?: { _id: string; code: string; title: string } | string | null;
  lectureId?: { _id: string; title: string; order: number } | string | null;
  mySubmission?: Submission | null;
  submissions?: Submission[];
  pendingReview?: number;
};

type CourseItem = { _id: string; code: string; title: string };
type LectureItem = { _id: string; title: string; courseId: { _id: string } | string; order: number };
type Submission = {
  _id: string;
  studentId: { _id: string; firstName: string; lastName: string; admissionNo?: string } | string;
  status: "submitted" | "late" | "graded";
  grade?: string;
  feedback?: string;
  attempts: { responseText: string; attachments: { url: string; name: string; size: number }[]; submittedAt: string }[];
};

type Kind = "" | "homework" | "diary";
type WorkFilter = "all" | "review" | "due";

const KIND_LABEL: Record<string, string> = { "": "All", homework: "Homework", diary: "Daily diary" };

const PROJECT_EXAMPLE = {
  title: "Project: Compare weekly rainfall",
  details: [
    "Use this sample data (rainfall in mm): Monday 4, Tuesday 12, Wednesday 0, Thursday 8, Friday 6.",
    "Create a labelled table and bar chart. Calculate the total and daily average. Name the wettest day and explain one pattern you see.",
    "Turn in one document, spreadsheet or photo of your work. Include your calculations.",
    "Marking guide (10 marks): correct table 2, labelled chart 3, correct calculations 3, clear explanation 2.",
  ].join("\n\n"),
};

const empty = {
  kind: "homework" as "homework" | "diary",
  title: "",
  details: "",
  classId: "",
  subjectId: "",
  courseId: "",
  lectureId: "",
  assignedDate: toDateInput(new Date()),
  dueDate: "",
};

const classLabel = (c?: { name: string; section: string } | null) => (c ? `${c.name}-${c.section}` : "—");

export default function HomeworkPage() {
  const [items, setItems] = useState<Entry[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [lectures, setLectures] = useState<LectureItem[]>([]);
  const [me, setMe] = useState<{ id: string; role: string }>({ id: "", role: "" });
  const [classFilter, setClassFilter] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [assignmentId, setAssignmentId] = useState("");
  const [kind, setKind] = useState<Kind>("");
  const [workFilter, setWorkFilter] = useState<WorkFilter>("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [form, setForm] = useState({ ...empty });
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [submissionTask, setSubmissionTask] = useState<Entry | null>(null);
  const [submissionText, setSubmissionText] = useState("");
  const [submissionFiles, setSubmissionFiles] = useState<{ url: string; name: string; size: number }[]>([]);
  const [submissionRequestId, setSubmissionRequestId] = useState("");
  const [submissionError, setSubmissionError] = useState("");
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [savingSubmission, setSavingSubmission] = useState(false);
  const [reviewTask, setReviewTask] = useState<Entry | null>(null);
  const [reviewRows, setReviewRows] = useState<Submission[]>([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [gradeForms, setGradeForms] = useState<Record<string, { grade: string; feedback: string }>>({});
  const loadRequest = useRef(0);
  const canPost = me.role === "admin" || me.role === "teacher";

  const load = useCallback(async () => {
    const requestId = ++loadRequest.current;
    const q = new URLSearchParams();
    if (classFilter) q.set("classId", classFilter);
    if (courseFilter) q.set("courseId", courseFilter);
    if (assignmentId) q.set("assignment", assignmentId);
    if (kind) q.set("kind", kind);
    if (canPost) q.set("reviewCounts", "1");
    setPageError("");
    try {
      const response = await fetch(`/api/homework?${q}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Homework could not be loaded.");
      if (requestId !== loadRequest.current) return;
      setItems(data.items || []);
    } catch (cause) {
      if (requestId === loadRequest.current) setPageError(cause instanceof Error ? cause.message : "Homework could not be loaded.");
    } finally {
      if (requestId === loadRequest.current) setLoading(false);
    }
  }, [assignmentId, canPost, classFilter, courseFilter, kind]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const courseId = params.get("courseId");
    const assignment = params.get("assignment");
    if (courseId) setCourseFilter(courseId);
    if (assignment) setAssignmentId(assignment);
    if (!assignment && params.get("due") === "1") {
      setKind("homework");
      setWorkFilter("due");
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        const user = d.user || {};
        setMe({ id: user.id || user._id || "", role: user.role || "" });
        if (user.role === "admin" || user.role === "teacher") {
          Promise.all([fetch("/api/classes"), fetch("/api/elearning?kind=course"), fetch("/api/elearning?kind=lecture")]).then(async ([classResponse, courseResponse, lectureResponse]) => {
            const [classData, courseData, lectureData] = await Promise.all([classResponse.json(), courseResponse.json(), lectureResponse.json()]);
            if (classResponse.ok) setClasses(classData.classes || []);
            if (courseResponse.ok) setCourses(courseData.courses || []);
            if (lectureResponse.ok) setLectures(lectureData.lectures || []);
          });
        }
      })
      .catch(() => {});
  }, []);

  // Students and parents have no class list; offer only the classes that appear in their entries.
  const filterClasses = useMemo(() => {
    if (canPost) return classes.map((c) => ({ _id: c._id, label: classLabel(c) }));
    const seen = new Map<string, string>();
    for (const i of items) if (i.classId) seen.set(i.classId._id, classLabel(i.classId));
    return [...seen].map(([_id, label]) => ({ _id, label }));
  }, [canPost, classes, items]);

  const subjectsOfClass = classes.find((c) => c._id === form.classId)?.subjects || [];
  const lecturesOfCourse = lectures.filter((lecture) => (typeof lecture.courseId === "object" ? lecture.courseId._id : lecture.courseId) === form.courseId);

  function openNew() {
    setEditing(null);
    setForm({ ...empty, classId: classFilter });
    setErr("");
    setOpen(true);
  }

  function openEdit(e: Entry) {
    setEditing(e);
    setForm({
      kind: e.kind,
      title: e.title,
      details: e.details || "",
      classId: e.classId?._id || "",
      subjectId: e.subjectId?._id || "",
      courseId: typeof e.courseId === "object" ? e.courseId?._id || "" : e.courseId || "",
      lectureId: typeof e.lectureId === "object" ? e.lectureId?._id || "" : e.lectureId || "",
      assignedDate: toDateInput(e.assignedDate),
      dueDate: e.dueDate ? toDateInput(e.dueDate) : "",
    });
    setErr("");
    setOpen(true);
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    setErr("");
    const res = await fetch(editing ? `/api/homework/${editing._id}` : "/api/homework", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        subjectId: form.subjectId || null,
        courseId: form.courseId || null,
        lectureId: form.lectureId || null,
        dueDate: form.kind === "homework" && form.dueDate ? form.dueDate : null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(data.error || "Could not save");
      return;
    }
    setOpen(false);
    setEditing(null);
    load();
  }

  function openTurnIn(entry: Entry) {
    setSubmissionTask(entry);
    setSubmissionText("");
    setSubmissionFiles([]);
    setSubmissionRequestId(crypto.randomUUID());
    setSubmissionError("");
  }

  async function uploadStudentFiles(files: FileList | null) {
    if (!files?.length || !submissionTask) return;
    if (submissionFiles.length + files.length > 5) {
      setSubmissionError("Attach up to five files to one submission.");
      return;
    }
    setUploadingFiles(true);
    setSubmissionError("");
    try {
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.set("kind", "submission");
        body.set("homeworkId", submissionTask._id);
        body.set("file", file);
        const response = await fetch("/api/uploads/lecture", { method: "POST", body });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Could not upload ${file.name}.`);
        const uploaded = { url: data.url as string, name: data.name as string, size: data.size as number };
        setSubmissionFiles((current) => [...current, uploaded]);
      }
    } catch (cause) {
      setSubmissionError(cause instanceof Error ? cause.message : "File upload failed.");
    } finally {
      setUploadingFiles(false);
    }
  }

  async function submitWork(ev: FormEvent) {
    ev.preventDefault();
    if (!submissionTask) return;
    setSavingSubmission(true);
    setSubmissionError("");
    try {
      const response = await fetch(`/api/homework/${submissionTask._id}/submissions`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: submissionRequestId, responseText: submissionText, attachments: submissionFiles }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Your work could not be submitted.");
      setSubmissionTask(null);
      await load();
    } catch (cause) {
      setSubmissionError(cause instanceof Error ? cause.message : "Your work could not be submitted.");
    } finally {
      setSavingSubmission(false);
    }
  }

  async function openReview(entry: Entry) {
    setReviewTask(entry);
    setReviewRows([]);
    setReviewError("");
    setReviewLoading(true);
    try {
      const response = await fetch(`/api/homework/${entry._id}/submissions`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Student work could not be loaded.");
      const rows = data.submissions || [];
      setReviewRows(rows);
      setGradeForms(Object.fromEntries(rows.map((row: Submission) => [row._id, { grade: row.grade || "", feedback: row.feedback || "" }])));
    } catch (cause) {
      setReviewError(cause instanceof Error ? cause.message : "Student work could not be loaded.");
    } finally {
      setReviewLoading(false);
    }
  }

  async function gradeWork(submissionId: string) {
    const grade = gradeForms[submissionId] || { grade: "", feedback: "" };
    setReviewError("");
    try {
      const response = await fetch(`/api/homework/submissions/${submissionId}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(grade),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Feedback could not be saved.");
      await openReview(reviewTask!);
      await load();
    } catch (cause) {
      setReviewError(cause instanceof Error ? cause.message : "Feedback could not be saved.");
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this entry?")) return;
    const res = await fetch(`/api/homework/${id}`, { method: "DELETE" });
    if (!res.ok) alert((await res.json().catch(() => ({}))).error || "Could not delete");
    load();
  }

  const canChange = (e: Entry) => me.role === "admin" || (me.role === "teacher" && !!me.id && e.createdBy === me.id);

  const today = toDateInput(new Date());
  const awaitingReview = items.reduce((total, entry) => total + (entry.pendingReview ?? 0), 0);
  const dueSoon = items.filter(entry => entry.kind === "homework" && entry.dueDate && (
    me.role === "student" ? !entry.mySubmission : toDateInput(entry.dueDate) >= today
  )).length;
  const className = filterClasses.find((c) => c._id === classFilter)?.label;
  const printTitle = {
    all: kind ? KIND_LABEL[kind] : "Homework & Diary",
    review: "Needs grading",
    due: "Due and overdue",
  }[workFilter];

  const days = useMemo(() => {
    const visible = workFilter === "review"
      ? items.filter(entry => (entry.pendingReview ?? 0) > 0)
      : workFilter === "due"
        ? items.filter(entry => entry.kind === "homework" && entry.dueDate && !entry.mySubmission)
        : items;
    const map = new Map<string, Entry[]>();
    for (const e of visible) {
      const day = toDateInput(e.assignedDate);
      const entries = map.get(day);
      if (entries) entries.push(e);
      else map.set(day, [e]);
    }
    return [...map];
  }, [items, workFilter]);

  function toggleWorkFilter(filter: Exclude<WorkFilter, "all">) {
    setKind("homework");
    setWorkFilter(current => current === filter ? "all" : filter);
  }

  return (
    <>
      <Hero
        title="Homework & Diary"
        subtitle={canPost ? "Post homework and the daily diary for a class — parents and students see it in their portal" : "Homework and diary notes from your teachers"}
        actionLabel={canPost ? "Add Entry" : undefined}
        onAction={canPost ? openNew : undefined}
      />

      <div className="stat-row">
        <div className="stat-tile"><div className="st-val">{days.reduce((total, [, entries]) => total + entries.length, 0)}</div><div className="st-lab">Entries shown</div></div>
        <div className="stat-tile"><div className="st-val">{canPost ? awaitingReview : dueSoon}</div><div className="st-lab">{canPost ? "Submissions to grade" : me.role === "student" ? "Due or overdue" : "Upcoming due dates"}</div></div>
        <div className="stat-tile"><div className="st-val">{days.length}</div><div className="st-lab">Days covered</div></div>
      </div>

      <div className="chips no-print" style={{ marginBottom: 14 }}>
        {assignmentId ? <a className="btn-ghost" href="/homework">Show all assignments</a> : null}
        {canPost && courses.length ? <select className={inputClass} value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)} aria-label="Filter by distance course"><option value="">All distance courses</option>{courses.map((course) => <option key={course._id} value={course._id}>{course.code} — {course.title}</option>)}</select> : null}
        {filterClasses.length > 1 || canPost ? (
          <select className={inputClass} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
            <option value="">All classes</option>
            {filterClasses.map((c) => <option key={c._id} value={c._id}>{c.label}</option>)}
          </select>
        ) : null}
        {(["", "homework", "diary"] as Kind[]).map((k) => (
          <button key={k || "all"} type="button" className={`filter-chip${kind === k && workFilter === "all" ? " active" : ""}`}
            aria-pressed={kind === k && workFilter === "all"} onClick={() => { setKind(k); setWorkFilter("all"); }}>
            {KIND_LABEL[k]}
          </button>
        ))}
        {canPost ? <button type="button" className={`filter-chip${workFilter === "review" ? " active" : ""}`}
          aria-pressed={workFilter === "review"} onClick={() => toggleWorkFilter("review")}>Needs grading</button> : null}
        {me.role === "student" ? <button type="button" className={`filter-chip${workFilter === "due" ? " active" : ""}`}
          aria-pressed={workFilter === "due"} onClick={() => toggleWorkFilter("due")}>Due and overdue</button> : null}
        <button
          type="button"
          className="btn-dark"
          disabled={!days.length}
          onClick={() => printSection("#homework-sheet", { title: printTitle, subtitle: className || "All classes" })}
        >
          Print
        </button>
      </div>

      <div id="homework-sheet">
        {pageError ? <div role="alert" className="alert err">{pageError} <button type="button" className="link-btn" onClick={() => void load()}>Retry</button></div> : null}
        {loading ? <EmptyState message="Loading…" /> : !days.length ? (
          <Panel title="Diary">
            <EmptyState message={assignmentId ? "This assignment is unavailable or outside your class or courses." : workFilter === "review" ? "No work is waiting for grading." : workFilter === "due"
              ? "You have no unsubmitted homework with a due date." : "No homework or diary notes match these filters."} />
          </Panel>
        ) : days.map(([day, list]) => (
          <Panel key={day} title={prettyDate(day)} meta={`${list.length} ${list.length === 1 ? "ENTRY" : "ENTRIES"}`}>
            {list.map((e) => {
              const overdue = me.role === "student" && e.kind === "homework" && !e.mySubmission && !!e.dueDate && toDateInput(e.dueDate) < today;
              return (
                <div key={e._id} className="nb-item">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h4>
                      {e.title}
                      <span className="badge">{e.kind === "diary" ? "Diary" : "Homework"}</span>
                      {overdue ? <StatusBadge status="overdue" /> : null}
                    </h4>
                    {e.details ? <p style={{ whiteSpace: "pre-wrap" }}>{e.details}</p> : null}
                    <div className="nb-meta">
                      {classLabel(e.classId)}
                      {e.courseId ? ` · Course: ${typeof e.courseId === "object" ? `${e.courseId.code} — ${e.courseId.title}` : "Distance course"}` : ""}
                      {e.lectureId ? ` · Lesson: ${typeof e.lectureId === "object" ? e.lectureId.title : "Linked lesson"}` : ""}
                      {e.subjectId ? ` · ${e.subjectId.name}` : ""}
                      {e.dueDate ? ` · Due ${prettyDate(e.dueDate)}` : ""}
                      {canPost && (e.pendingReview ?? 0) > 0 ? ` · ${e.pendingReview} to grade` : ""}
                      {e.createdByName ? ` · ${e.createdByName}` : ""}
                    </div>
                  </div>
                  {canPost && e.kind === "homework" ? <div className="row-actions no-print" style={{ alignSelf: "flex-start" }}><button type="button" className="link-btn" onClick={() => void openReview(e)}>Review work</button></div> : null}
                  {canChange(e) ? <div className="row-actions no-print" style={{ alignSelf: "flex-start" }}>
                    <button type="button" className="link-btn" onClick={() => openEdit(e)}>Edit</button>
                    <button type="button" className="link-btn danger" onClick={() => remove(e._id)}>Delete</button>
                  </div> : null}
                  {me.role === "student" && e.kind === "homework" ? (
                    <div className="stack no-print" style={{ minWidth: 190 }}>
                      {e.mySubmission ? <div>
                        <StatusBadge status={e.mySubmission.status} />
                        {e.mySubmission.status === "graded" ? <p><strong>{e.mySubmission.grade}</strong>{e.mySubmission.feedback ? ` · ${e.mySubmission.feedback}` : ""}</p> : <small>Submitted · awaiting teacher review</small>}
                      </div> : null}
                      {!e.mySubmission || e.mySubmission.status === "graded" ? <button type="button" className="btn-primary" onClick={() => openTurnIn(e)}>{e.mySubmission ? "Resubmit work" : "Turn in work"}</button> : null}
                    </div>
                  ) : null}
                  {me.role === "parent" && e.submissions?.length ? <div className="stack" style={{ width: "100%" }}>
                    {e.submissions.map((submission) => {
                      const student = typeof submission.studentId === "object" ? submission.studentId : null;
                      return <div key={submission._id} className="nb-meta">{student ? `${student.firstName} ${student.lastName}` : "Linked child"}: <StatusBadge status={submission.status} />{submission.grade ? ` · ${submission.grade}` : ""}{submission.feedback ? ` · ${submission.feedback}` : ""}</div>;
                    })}
                  </div> : null}
                </div>
              );
            })}
          </Panel>
        ))}
      </div>

      {reviewTask ? <Panel title={`Student submissions · ${reviewTask.title}`} meta={`${reviewRows.length} LEARNERS`}>
        <div className="row-actions" style={{ justifyContent: "flex-end" }}><button type="button" className="btn-ghost" onClick={() => setReviewTask(null)}>Close review</button></div>
        {reviewError ? <div role="alert" className="alert err">{reviewError}</div> : null}
        {reviewLoading ? <EmptyState message="Loading student work…" /> : !reviewRows.length ? <EmptyState message="No student work has been submitted for this task yet." /> : reviewRows.map((submission) => {
          const student = typeof submission.studentId === "object" ? submission.studentId : null;
          const latest = submission.attempts[submission.attempts.length - 1];
          const form = gradeForms[submission._id] || { grade: submission.grade || "", feedback: submission.feedback || "" };
          return <div key={submission._id} className="card stack" style={{ marginTop: 12 }}>
            <div className="row-actions"><strong>{student ? `${student.firstName} ${student.lastName}${student.admissionNo ? ` · ${student.admissionNo}` : ""}` : "Student"}</strong><StatusBadge status={submission.status} />{latest ? <small>Submitted {prettyDate(latest.submittedAt)}</small> : null}</div>
            {latest?.responseText ? <p style={{ whiteSpace: "pre-wrap" }}>{latest.responseText}</p> : null}
            {latest?.attachments?.map((file) => <a key={file.url} className="link-btn" href={file.url} target="_blank" rel="noreferrer">Open {file.name}</a>)}
            <div className="form-grid"><Field label="Grade / mark"><input className={inputClass} maxLength={40} value={form.grade} onChange={(event) => setGradeForms((current) => ({ ...current, [submission._id]: { ...form, grade: event.target.value } }))} /></Field><Field label="Feedback"><textarea className={inputClass} rows={2} maxLength={4000} value={form.feedback} onChange={(event) => setGradeForms((current) => ({ ...current, [submission._id]: { ...form, feedback: event.target.value } }))} /></Field></div>
            <div className="row-actions" style={{ justifyContent: "flex-end" }}><button type="button" className="btn-primary" onClick={() => void gradeWork(submission._id)}>Save feedback</button></div>
          </div>;
        })}
      </Panel> : null}

      <ModalForm
        open={open}
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={onSubmit}
        title={editing ? "Edit Entry" : "New Homework / Diary Entry"}
        subtitle="Visible to the students of the chosen class and to their parents"
        submitLabel={editing ? "Save changes" : "Post"}
      >
        {err ? <div className="alert err">{err}</div> : null}
        <div className="form-grid">
          <Field label="Type">
            <select className={inputClass} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as "homework" | "diary", courseId: "", lectureId: "" })}>
              <option value="homework">Homework</option>
              <option value="diary">Daily diary note</option>
            </select>
          </Field>
          {form.kind === "homework" ? <Field label="Distance course (optional)">
            <select className={inputClass} value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value, lectureId: "" })}>
              <option value="">No distance course</option>
              {courses.map((course) => <option key={course._id} value={course._id}>{course.code} — {course.title}</option>)}
            </select>
          </Field> : null}
          <Field label="Class" required={!form.courseId}>
            <select className={inputClass} value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value, subjectId: "" })} required={!form.courseId}>
              <option value="">{form.courseId ? "Optional class link" : "Select class"}</option>
              {classes.map((c) => <option key={c._id} value={c._id}>{classLabel(c)}</option>)}
            </select>
          </Field>
          <Field label="Subject (optional)">
            <select className={inputClass} value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} disabled={!form.classId}>
              <option value="">No specific subject</option>
              {subjectsOfClass.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </Field>
          {form.kind === "homework" && form.classId && form.subjectId ? <div className="form-grid one"><SyllabusTopics classId={form.classId} subjectId={form.subjectId} current={form.title.replace(/^Homework: /, "")} onPick={(topic) => setForm((current) => ({ ...current, title: !current.title.trim() || current.title.startsWith("Homework: ") ? "Homework: " + topic : current.title }))} /></div> : null}
          {form.courseId ? <Field label="Lesson (optional)">
            <select className={inputClass} value={form.lectureId} onChange={(e) => setForm({ ...form, lectureId: e.target.value })}>
              <option value="">Course-level task</option>
              {lecturesOfCourse.map((lecture) => <option key={lecture._id} value={lecture._id}>{lecture.order}. {lecture.title}</option>)}
            </select>
          </Field> : null}
          <Field label="Date given">
            <input type="date" className={inputClass} value={form.assignedDate} onChange={(e) => setForm({ ...form, assignedDate: e.target.value })} />
          </Field>
          {form.kind === "homework" ? (
            <Field label="Due date (optional)">
              <input type="date" className={inputClass} value={form.dueDate} min={form.assignedDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </Field>
          ) : null}
        </div>
        <div className="form-grid one" style={{ marginTop: 14 }}>
          {!editing && form.kind === "homework" && !form.title.trim() && !form.details.trim() ? (
            <div><button type="button" className="btn-ghost" onClick={() => setForm(current => ({ ...current, ...PROJECT_EXAMPLE }))}>Use sample project brief</button></div>
          ) : null}
          <Field label="Title" required>
            <input className={inputClass} value={form.title} maxLength={200} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </Field>
          <Field label="Details">
            <textarea className={inputClass} rows={5} maxLength={4000} value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} />
          </Field>
        </div>
      </ModalForm>

      <ModalForm
        open={!!submissionTask}
        onClose={() => { if (!uploadingFiles && !savingSubmission) setSubmissionTask(null); }}
        onSubmit={submitWork}
        title={`Turn in · ${submissionTask?.title || "Homework"}`}
        subtitle={submissionTask?.dueDate ? `Due ${prettyDate(submissionTask.dueDate)}. Late work is marked for teacher review.` : "Your work saves with your course or class."}
        submitLabel={savingSubmission ? "Submitting…" : "Submit work"}
        submitDisabled={savingSubmission || uploadingFiles}
      >
        {submissionError ? <div role="alert" className="alert err">{submissionError}</div> : null}
        <div className="stack">
          {submissionTask?.details ? <p style={{ whiteSpace: "pre-wrap" }}>{submissionTask.details}</p> : null}
          <Field label="Your answer / notes">
            <textarea className={inputClass} rows={5} maxLength={10000} value={submissionText} onChange={(event) => setSubmissionText(event.target.value)} placeholder="Write your answer or explain your attached work" />
          </Field>
          <Field label="Attach work (up to 5 files, 50 MB each)">
            <input type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.rtf,.odt,.ods,.odp,.png,.jpg,.jpeg,.gif,.webp,.mp4,.webm,.mov,.mp3,.m4a,.wav,.zip" disabled={uploadingFiles || submissionFiles.length >= 5} onChange={(event) => { void uploadStudentFiles(event.target.files); event.currentTarget.value = ""; }} />
          </Field>
          {uploadingFiles ? <p role="status">Uploading files…</p> : null}
          {submissionFiles.map((file) => <div key={file.url} className="row-actions"><a className="link-btn" href={file.url} target="_blank" rel="noreferrer">{file.name}</a><button type="button" className="link-btn danger" onClick={() => setSubmissionFiles((current) => current.filter((item) => item.url !== file.url))}>Remove</button></div>)}
        </div>
      </ModalForm>
    </>
  );
}

"use client";
import { EarlyLessonPlayer, type InteractiveContent } from "@/components/EarlyLessonPlayer";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EmptyState, Panel, StatusBadge } from "@/components/ui";
import { PersonPhoto } from "@/components/PersonPhoto";
import { StudentProfileView } from "@/components/students/StudentProfileView";
import { MyCourses } from "@/components/elearning/MyCourses";
import { LearningSummary } from "@/components/LearningSummary";
import { LearningJourney } from "@/components/LearningJourney";
import { IdentityBar } from "@/components/elearning/IdentityBar";
import { prettyDate, toDateInput } from "@/lib/types";

type Child = {
  _id: string;
  name: string;
  admissionNo: string;
  className: string;
  photoUrl: string | null;
  learnerType?: "school" | "external";
};

/** Parent / student portal: pick a child (parents with several), then their full record, read-only. */
export default function PortalPage() {
  const [children, setChildren] = useState<Child[] | null>(null);
  const [role, setRole] = useState("");
  const [active, setActive] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/portal/children", { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => {
        if (controller.signal.aborted) return;
        const list: Child[] = d.children || [];
        setChildren(list);
        setRole(d.role || "");
        const wanted = new URLSearchParams(window.location.search).get("child");
        setActive(list.find((c) => c._id === wanted)?._id || list[0]?._id || "");
      })
      .catch(() => { /* aborted / unavailable portal is handled by the empty state */ });
    return () => controller.abort();
  }, []);

  if (!children) return <div className="tp-loading">Loading…</div>;
  if (!children.length) {
    return (
      <EmptyState
        message={
          role === "parent"
            ? "No children are linked to your login yet. Please ask the school office to link your child."
            : "Your login is not linked to a student record yet. Please contact the school office."
        }
      />
    );
  }

  return (
    <>
      {children.length > 1 ? (
        <div className="portal-kids no-print">
          {children.map((c) => (
            <button
              key={c._id}
              type="button"
              className={`portal-kid${active === c._id ? " on" : ""}`}
              onClick={() => {
                setActive(c._id);
                window.history.replaceState(null, "", `/portal?child=${c._id}`);
              }}
            >
              <PersonPhoto kind="student" id={c._id} url={c.photoUrl} name={c.name} size={44} />
              <span>
                <b>{c.name}</b>
                <small>{c.className || c.admissionNo}</small>
              </span>
            </button>
          ))}
        </div>
      ) : null}
      {active ? (
        <IdentityBar
          role={role === "parent" ? "parent" : "student"}
          name={children.find((child) => child._id === active)?.name}
          learnerType={children.find((child) => child._id === active)?.learnerType ?? null}
          admissionNo={children.find((child) => child._id === active)?.admissionNo}
          verb={role === "parent" ? "Parent view of" : "Signed in as"}
        />
      ) : null}
      {active ? <StudentProfileView key={active} id={active} portal /> : null}
      {active && role === "student" ? <OnlinePapers key={active} /> : null}
      {active ? (
        <ClassLearning
          key={active}
          childId={active}
          student={role === "student"}
          external={children.find((child) => child._id === active)?.learnerType === "external"}
        />
      ) : null}
    </>
  );
}

type Learning = {
  className: string;
  assignments: { _id: string; title: string; dueDate: string; overdue: boolean }[];
  subjects: {
    id: string; name: string;
    syllabus?: { title: string; notes?: string; board?: string; textbook?: string; units: { no: number; title: string; topics: string[] }[] };
    visualLessons: { _id: string; unit?: string; topic: string; ageBand: string; language: string; summary: string; videoUrl?: string; visualUrl?: string; audioUrl?: string; transcript?: string; practice: { prompt: string; answer?: string }[]; completed?: boolean; interactive?: InteractiveContent }[];
    materials: { _id: string; title: string; pages: number; completed?: boolean }[];
  }[];
};

function ClassLearning({ childId, student, external = false }: { childId: string; student: boolean; external?: boolean }) {
  const [data, setData] = useState<Learning>();
  const [error, setError] = useState(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/portal/learning?child=" + encodeURIComponent(childId), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const result: Learning = await response.json();
        const today = toDateInput(new Date());
        if (!controller.signal.aborted) {
          setData({
            ...result,
            assignments: result.assignments.map((assignment) => ({
              ...assignment,
              overdue: toDateInput(assignment.dueDate) < today,
            })),
          });
        }
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [childId]);

  async function setComplete(resourceId: string, completed: boolean) {
    const response = await fetch("/api/portal/learning/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resourceId, completed }) });
    if (!response.ok || !mounted.current) return;
    setData((current) => current ? { ...current, subjects: current.subjects.map((subject) => ({ ...subject, materials: subject.materials.map((item) => item._id === resourceId ? { ...item, completed } : item), visualLessons: subject.visualLessons.map((item) => item._id === resourceId ? { ...item, completed } : item) })) } : current);
  }

  return <Panel title={data?.className ? "My Learning · " + data.className : "My Learning"} exportable={false}>
    <MyCourses key={childId} learnerId={childId} student={student} external={external} />
    {data ? <section aria-labelledby="learning-assignments">
      <div className="section-heading">
        <h3 id="learning-assignments">Due assignments and projects</h3>
        <Link href={student ? "/homework?due=1" : "/homework"} className="link-btn">Open Homework</Link>
      </div>
      {data.assignments.length ? data.assignments.map(assignment => (
        <div key={assignment._id} className="nb-item">
          <div>
            <h4><Link href={"/homework?assignment=" + encodeURIComponent(assignment._id)}>{assignment.title}</Link></h4>
            <p className="nb-meta">Due {prettyDate(assignment.dueDate)}</p>
          </div>
          {assignment.overdue ? <StatusBadge status="overdue" /> : null}
        </div>
      )) : <p>No unsubmitted assignments with a due date.</p>}
    </section> : null}
    {data?.subjects.length ? <LearningSummary student={student} assignmentsDue={data.assignments.length} subjects={data.subjects.map(subject => ({ id: subject.id, name: subject.name, lessons: subject.visualLessons ?? [], materials: subject.materials }))} /> : null}
    {data?.subjects.length ? <details className="learn-journey" open><summary>My learning journey</summary><LearningJourney key={childId} studentId={childId} links={[{ label: "Homework & Diary", href: student ? "/homework?due=1" : "/homework" }, { label: "My Results", href: "/portal?tab=results&child=" + childId }]} /></details> : null}
    {error ? <p role="alert">Could not load class learning materials.</p> : !data ? <p>Loading class subjects…</p>
      : !data.subjects.length ? (external ? null : <EmptyState message="No subjects are assigned to this class yet." />)
      : data.subjects.map((subject) => <details key={subject.id} id={"learn-subject-" + subject.id}>
        <summary>{subject.name}</summary>
        <h4>Syllabus</h4>
        {subject.syllabus ? <ol>{subject.syllabus.units.map((unit) =>
          <li key={unit.no}><strong>{unit.title}</strong><p>{unit.topics.join(", ")}</p></li>
        )}</ol> : <p>No syllabus is available for this subject yet.</p>}
        {subject.syllabus?.board || subject.syllabus?.textbook ? <p className="nb-meta">{[subject.syllabus.board, subject.syllabus.textbook && "Textbook: " + subject.syllabus.textbook].filter(Boolean).join(" · ")}</p> : null}
        {subject.syllabus?.notes && <><h4>Teacher notes</h4><p style={{ whiteSpace: "pre-wrap" }}>{subject.syllabus.notes}</p></>}
        <h4>Visual lessons</h4>
        {subject.visualLessons?.length ? <div className="student-lesson-grid">{subject.visualLessons.map((lesson) => <details key={lesson._id} className={`student-lesson ${lesson.completed ? "done" : ""}`}>
          <summary><strong>{lesson.topic}</strong>{lesson.unit ? ` — ${lesson.unit}` : ""} · {lesson.language}</summary>
          <div className="student-lesson-body"><p>{lesson.summary}</p>
          {lesson.interactive ? <EarlyLessonPlayer item={{ ...lesson.interactive, videoUrl: lesson.videoUrl, visualUrl: lesson.visualUrl, audioUrl: lesson.audioUrl }} language={lesson.language} onQuizFinished={student ? async answers => {
            const response = await fetch("/api/portal/learning/progress", {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ resourceId: lesson._id, answers }),
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error("Quiz attempt was not saved");
            return { correct: Array.isArray(result.correct) ? result.correct as boolean[] : undefined };
          } : undefined} onActivity={student ? async activity => {
            await fetch("/api/portal/learning/progress", {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ resourceId: lesson._id, activity }),
            }).catch(() => undefined);
          } : undefined} /> : null}
          {lesson.videoUrl ? <p><a href={lesson.videoUrl} target="_blank" rel="noreferrer">Watch lesson video</a></p> : null}
          {lesson.visualUrl ? <p><a href={lesson.visualUrl} target="_blank" rel="noreferrer">Open chart / visual</a></p> : null}
          {lesson.transcript ? <details><summary>Read lesson</summary><p style={{ whiteSpace: "pre-wrap" }}>{lesson.transcript}</p></details> : null}
          {lesson.practice?.length ? <><h5>Quick practice</h5><ol>{lesson.practice.map((item, index) => <li key={index}>{item.prompt}{item.answer ? <details><summary>Check answer</summary>{item.answer}</details> : null}</li>)}</ol></> : null}
          {student ? <button type="button" className={lesson.completed ? "btn-ghost" : "btn-primary"} onClick={() => void setComplete(lesson._id, !lesson.completed)}>{lesson.completed ? "Mark as not completed" : "Mark lesson completed"}</button> : null}</div>
        </details>)}</div> : <p>No visual lesson has been published for this subject yet.</p>}
        <h4>Study material</h4>
        {subject.materials.length ? <ul>{subject.materials.map((file) =>
          <li key={file._id}>{student ? <a href={"/api/assistant?doc=" + file._id}>{file.title}</a> : file.title} · {file.pages} pages {student && <label style={{ marginLeft: 8 }}><input type="checkbox" checked={Boolean(file.completed)} onChange={(event) => void setComplete(file._id, event.target.checked)} /> Completed</label>}</li>
        )}</ul> : <p>No study material has been published for this subject yet.</p>}
      </details>)}
  </Panel>;
}

type OnlinePaper = {
  id: string;
  title: string;
  submitted: boolean;
  timeLimitMinutes?: number;
  result?: { obtainedMarks?: number; autoMarkedTotal?: number; pendingReview?: number; finalMarks?: number };
  sections: { title: string; instructions: string; questions: { text: string; options?: string[]; marks: number }[] }[];
};

function OnlinePapers() {
  const [papers, setPapers] = useState<OnlinePaper[]>();
  const [activePaperId, setActivePaperId] = useState("");
  const [activeStartedAt, setActiveStartedAt] = useState("");
  const [clockNow, setClockNow] = useState(0);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/portal/papers", { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!controller.signal.aborted) { setPapers(data.papers); setActivePaperId(data.activePaperId || ""); setActiveStartedAt(data.activeStartedAt || ""); }
    }).catch(() => { if (!controller.signal.aborted) setNotice("Could not load online papers."); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const active = papers?.find((paper) => paper.id === activePaperId);
    if (!active || !activeStartedAt) return;
    const update = () => setClockNow(Date.now());
    let timer: number | undefined;
    const initialUpdate = window.setTimeout(() => {
      update();
      timer = window.setInterval(update, 1000);
    }, 0);
    return () => {
      window.clearTimeout(initialUpdate);
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [papers, activePaperId, activeStartedAt]);

  const activePaper = papers?.find((paper) => paper.id === activePaperId);
  const remainingSeconds = activePaper && activeStartedAt
    ? Math.max(0, Math.ceil((new Date(activeStartedAt).getTime() + (activePaper.timeLimitMinutes || 60) * 60_000 - clockNow) / 1000))
    : null;

  async function start(paper: OnlinePaper) {
    setBusy(true);
    try {
      const response = await fetch("/api/portal/papers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "start", id: paper.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setActivePaperId(paper.id);
      setActiveStartedAt(data.startedAt || new Date().toISOString());
      setNotice(`Assessment mode started. You have ${data.timeLimitMinutes || paper.timeLimitMinutes || 60} minutes. Notes and AI are locked until submission.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not start paper."); }
    finally { setBusy(false); }
  }

  async function submit(paper: OnlinePaper, form: HTMLFormElement) {
    const answers = new FormData(form).getAll("answer");
    setBusy(true);
    try {
      const response = await fetch("/api/portal/papers", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit", id: paper.id, answers }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setPapers((current) => current?.map((item) => item.id === paper.id ? { ...item, submitted: true, result: data.result } : item));
      setActivePaperId("");
      setActiveStartedAt("");
      setNotice("Paper submitted.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not submit the paper.");
    } finally {
      setBusy(false);
    }
  }

  return <Panel title="Online papers" exportable={false}>
    <p role="status">{notice}</p>
    {papers?.length === 0 && <p>No papers have been published for your class.</p>}
    {papers?.map((paper) => <details key={paper.id}>
      <summary>{paper.title}{paper.submitted ? " · Submitted" : ""}</summary>
      {paper.submitted && paper.result?.obtainedMarks !== undefined && <p>
        {paper.result.pendingReview ? "Objective marks" : "Final marks"}: {paper.result.finalMarks ?? paper.result.obtainedMarks} / {paper.result.autoMarkedTotal}.
        {paper.result.pendingReview ? " Questions pending teacher review: " + paper.result.pendingReview : ""}
      </p>}
      {!paper.submitted && activePaperId !== paper.id && <button type="button" className="btn-primary" disabled={busy || Boolean(activePaperId)} onClick={() => void start(paper)}>Start online paper</button>}
      {!paper.submitted && activePaperId === paper.id && <form onSubmit={(event) => {
        event.preventDefault();
        void submit(paper, event.currentTarget);
      }}>
        <p role="timer" style={{ fontWeight: 700, color: remainingSeconds === 0 ? "var(--red)" : undefined }}>Time remaining: {remainingSeconds === null ? "Loading" : `${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, "0")}`}</p>
        {remainingSeconds === 0 && <p role="alert">Time is over. Contact your teacher; the server will not accept a late submission.</p>}
        {paper.sections.map((section, index) => <fieldset key={index} disabled={busy}>
          <legend>{section.title}</legend>
          <p>{section.instructions}</p>
          {section.questions.map((question, number) => <label key={number} style={{ display: "block", marginBottom: 12 }}>
            {question.text} ({question.marks} marks)
            {question.options?.length ? <select name="answer" defaultValue="">
              <option value="">Choose an answer</option>
              {question.options.map((option, i) => <option key={i} value={option}>{option}</option>)}
            </select> : <textarea name="answer" rows={3} maxLength={5000} />}
          </label>)}
        </fieldset>)}
        <button type="submit" className="btn-primary" disabled={busy || remainingSeconds === 0}>Submit paper</button>
      </form>}
    </details>)}
  </Panel>;
}

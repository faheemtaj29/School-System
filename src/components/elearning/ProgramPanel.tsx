"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyState, Field, Panel, inputClass } from "@/components/ui";
import { fullName } from "@/lib/types";
import { ACTIVITY_LABELS, STAGES, STAGE_BY_KEY, type StageKey } from "@/lib/levelStages";

type ProgramCourseRef = { _id: string; code: string; title: string; level?: string; mode?: string };
type Program = {
  _id: string;
  code: string;
  title: string;
  description?: string;
  courseIds: ProgramCourseRef[];
  level: string;
  audience: string;
  credentialType: "certificate" | "diploma";
  issuerRoles: string[];
  status: string;
  thumbnail?: string;
  branchCode?: string;
  stage?: string;
  academicSession?: string;
  intake?: string;
  language?: string;
};
type ProgramProgress = {
  program: Program;
  courses: { courseId: string; code: string; title: string; status: string; percent: number; completed: boolean }[];
  total: number;
  completed: number;
  percent: number;
  eligible: boolean;
  remaining: string[];
  selected?: boolean;
  studentId?: string | null;
};
type Award = { _id: string; awardNo: string; title: string; issueDate: string; studentId?: { firstName: string; lastName?: string; admissionNo?: string }; programId?: { title: string } };
type Learner = { _id: string; firstName: string; lastName?: string; admissionNo?: string };

const blank = {
  code: "",
  title: "",
  description: "",
  courseIds: [] as string[],
  level: "certificate",
  audience: "both",
  credentialType: "certificate",
  issuerRoles: ["admin"] as string[],
  status: "open",
  thumbnail: "",
  branchCode: "",
  stage: "" as "" | StageKey,
  academicSession: "",
  intake: "",
  language: "",
};

export function ProgramPanel({ canManage, isStudent, learners, courses }: {
  canManage: boolean;
  isStudent: boolean;
  learners: Learner[];
  courses: ProgramCourseRef[];
}) {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [progress, setProgress] = useState<Record<string, ProgramProgress>>({});
  const [awards, setAwards] = useState<Award[]>([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<Program | null>(null);
  const [selectedProgram, setSelectedProgram] = useState("");
  const [awardLearner, setAwardLearner] = useState("");
  const [awardNo, setAwardNo] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [programResponse, awardResponse] = await Promise.all([
        fetch("/api/elearning?kind=program"),
        fetch("/api/elearning?kind=program-award"),
      ]);
      if (!programResponse.ok || !awardResponse.ok) throw new Error("Program data could not be loaded.");
      const [programData, awardData] = await Promise.all([programResponse.json(), awardResponse.json()]);
      const list: Program[] = programData.programs || [];
      setPrograms(list);
      setAwards(awardData.awards || []);
      const details = await Promise.all(list.map(async (program) => {
        const response = await fetch(`/api/elearning?kind=program&programId=${encodeURIComponent(program._id)}`);
        if (!response.ok) return null;
        const data = await response.json();
        return [program._id, data.progress] as const;
      }));
      setProgress(Object.fromEntries(details.filter(Boolean) as (readonly [string, ProgramProgress])[]));
    } catch (cause) {
      setMessage({ ok: false, text: cause instanceof Error ? cause.message : "Program data could not be loaded." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function saveProgram(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/elearning?kind=program${editing ? `&id=${encodeURIComponent(editing._id)}` : ""}`, {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(Object.entries(form).filter(([key, value]) => !(["stage", "academicSession", "intake", "language"].includes(key) && value === "")))),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Program could not be saved.");
      setForm(blank);
      setEditing(null);
      setMessage({ ok: true, text: "Program saved." });
      await load();
    } catch (cause) {
      setMessage({ ok: false, text: cause instanceof Error ? cause.message : "Program could not be saved." });
    } finally { setBusy(false); }
  }

  async function issueAward() {
    if (!selectedProgram || !awardLearner) { setMessage({ ok: false, text: "Choose a program and learner." }); return; }
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/elearning?kind=program-award", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programId: selectedProgram,
          studentId: awardLearner,
          title: programs.find((item) => item._id === selectedProgram)?.title || "Program Certificate",
          awardNo: awardNo.trim() || `PC-${Date.now().toString().slice(-6)}`,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Program award could not be issued.");
      setAwardNo("");
      setMessage({ ok: true, text: "Program award issued." });
      await load();
    } catch (cause) {
      setMessage({ ok: false, text: cause instanceof Error ? cause.message : "Program award could not be issued." });
    } finally { setBusy(false); }
  }

  function edit(program: Program) {
    setEditing(program);
    setForm({
      code: program.code,
      title: program.title,
      description: program.description || "",
      courseIds: (program.courseIds || []).map((course) => String(course._id)),
      level: program.level,
      audience: program.audience,
      credentialType: program.credentialType,
      issuerRoles: program.issuerRoles,
      status: program.status,
      thumbnail: program.thumbnail || "",
      branchCode: program.branchCode || "",
      stage: (program.stage as StageKey) || "",
      academicSession: program.academicSession || "",
      intake: program.intake || "",
      language: program.language || "",
    });
  }

  function chooseStage(key: StageKey) {
    const stage = STAGE_BY_KEY[key];
    setForm((current) => ({
      ...current,
      stage: key,
      level: stage.course.level,
      audience: stage.course.audience,
      credentialType: stage.course.credentialType === "diploma" ? "diploma" : "certificate",
    }));
  }

  function toggleCourse(id: string) {
    setForm((current) => ({
      ...current,
      courseIds: current.courseIds.includes(id) ? current.courseIds.filter((item) => item !== id) : [...current.courseIds, id],
    }));
  }

  return (
    <Panel title={isStudent ? "My Programs" : "Certificate Programs"} meta={`${programs.length} PROGRAMS`}>
      {message ? <div className={`alert ${message.ok ? "ok" : "err"}`}>{message.text}</div> : null}
      {loading ? <p role="status">Loading programs…</p> : !programs.length ? (
        <EmptyState message={isStudent ? "No programs are open yet." : "Create a program from your existing courses."} />
      ) : (
        <div className="cat-grid">
          {programs.map((program) => {
            const detail = progress[program._id];
            const courseList = detail?.courses || (program.courseIds || []).map((course) => ({
              courseId: String(course._id), code: course.code, title: course.title, status: "missing", percent: 0, completed: false,
            }));
            return (
              <article key={program._id} className="cat-card">
                <div className="cat-top">
                  <span className="cat-code">{program.code}</span>
                  <span className="cat-mode" style={program.stage && STAGE_BY_KEY[program.stage as StageKey] ? { background: STAGE_BY_KEY[program.stage as StageKey].tint, color: STAGE_BY_KEY[program.stage as StageKey].ink } : undefined}>{program.stage && STAGE_BY_KEY[program.stage as StageKey] ? STAGE_BY_KEY[program.stage as StageKey].label : program.credentialType}</span>
                </div>
                <h4>{program.title}</h4>
                {program.description ? <p>{program.description}</p> : null}
                <ul className="cat-facts">
                  <li>{courseList.length} courses · {program.audience === "both" ? "school + external" : program.audience}</li>
                  <li>{detail?.completed || 0}/{detail?.total || courseList.length} completed · {detail?.percent || 0}%</li>
                  <li>{detail?.selected === false ? (canManage ? "Choose a learner to view progress" : "Open a linked learner to view progress") : detail?.eligible ? "Program certificate ready" : `Remaining: ${detail?.remaining.join(", ") || "all courses"}`}</li>
                </ul>
                <div className="progress"><i style={{ width: `${Math.min(100, detail?.percent || 0)}%` }} /></div>
                <div className="cat-foot">
                  <span className="badge present">{program.status}</span>
                  {canManage ? <button type="button" className="link-btn" onClick={() => edit(program)}>Edit</button> : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {canManage ? (
        <form onSubmit={saveProgram} className="site-form" style={{ marginTop: 18 }}>
          <h3>{editing ? "Edit program" : "Set up a learning program"}</h3>
          <p className="stage-step"><b>Step 1</b> Choose the level, then <b>Step 2</b> check what it sets up, <b>Step 3</b> add the code and title, <b>Step 4</b> pick the courses, <b>Step 5</b> save.</p>
          <div className="stage-picker" role="radiogroup" aria-label="Level and type">
            {STAGES.map((stage) => (
              <button key={stage.key} type="button" role="radio" aria-checked={form.stage === stage.key} className={`stage-card${form.stage === stage.key ? " on" : ""}`} style={{ ["--stage" as string]: stage.color, ["--stage-tint" as string]: stage.tint }} onClick={() => chooseStage(stage.key)}>
                <b>{stage.label}</b>
                <small>{stage.blurb}</small>
              </button>
            ))}
          </div>
          <details className="stage-compare">
            <summary>Compare all levels</summary>
            <div className="table-scroll">
              <table className="reg">
                <thead><tr><th>Level</th><th>Structure</th><th>Activities</th><th>Progress shown as</th><th>Parent view</th></tr></thead>
                <tbody>
                  {STAGES.map((stage) => (
                    <tr key={stage.key}>
                      <th scope="row" style={{ color: stage.ink }}>{stage.label}</th>
                      <td>{stage.structure}</td>
                      <td>{stage.activities.map((key) => ACTIVITY_LABELS[key].label).join(", ")}</td>
                      <td>{stage.progress}</td>
                      <td>{stage.parentView}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          {form.stage && STAGE_BY_KEY[form.stage] ? (() => {
            const stage = STAGE_BY_KEY[form.stage];
            return (
              <aside className="stage-summary" style={{ ["--stage" as string]: stage.color, ["--stage-tint" as string]: stage.tint }}>
                <h4>{stage.label} sets up</h4>
                <dl>
                  <dt>Structure</dt><dd>{stage.structure}</dd>
                  <dt>Activities switched on</dt><dd>{stage.activities.map((key) => ACTIVITY_LABELS[key].label).join(", ")}</dd>
                  <dt>Progress shown as</dt><dd>{stage.progress}</dd>
                  <dt>Parent view</dt><dd>{stage.parentView}</dd>
                </dl>
                <p>Credentials are internal awards issued by your school. Level, audience and credential below follow this choice and can still be changed.</p>
              </aside>
            );
          })() : null}
          <div className="form-grid">
            <Field label="Code" required><input className={inputClass} required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
            <Field label="Title" required><input className={inputClass} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Description"><input className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <Field label="Level">
              <select className={inputClass} value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
                <option value="certificate">Certificate</option><option value="diploma">Diploma</option><option value="short">Short</option><option value="degree">Degree</option>
              </select>
            </Field>
            <Field label="Audience">
              <select className={inputClass} value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                <option value="both">School + external</option><option value="school">School only</option><option value="external">External only</option>
              </select>
            </Field>
            <Field label="Credential">
              <select className={inputClass} value={form.credentialType} onChange={(e) => setForm({ ...form, credentialType: e.target.value as "certificate" | "diploma" })}>
                <option value="certificate">Certificate</option><option value="diploma">Diploma</option>
              </select>
            </Field>
            <Field label="Status">
              <select className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="open">Open</option><option value="draft">Draft</option><option value="closed">Closed</option>
              </select>
            </Field>
            <Field label="Academic session (optional)"><input className={inputClass} placeholder="2026-27" value={form.academicSession} onChange={(e) => setForm({ ...form, academicSession: e.target.value })} /></Field>
            <Field label="Intake or session (optional)"><input className={inputClass} placeholder="Spring 2027" value={form.intake} onChange={(e) => setForm({ ...form, intake: e.target.value })} /></Field>
            <Field label="Language (optional)"><input className={inputClass} placeholder="English, Urdu" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} /></Field>
            <Field label="Thumbnail URL"><input className={inputClass} value={form.thumbnail} onChange={(e) => setForm({ ...form, thumbnail: e.target.value })} /></Field>
          </div>
          <Field label="Courses in this program">
            <div className="course-picker">
              {courses.map((course) => (
                <label key={course._id} className="course-picker-item">
                  <input type="checkbox" checked={form.courseIds.includes(course._id)} onChange={() => toggleCourse(course._id)} />
                  <span>{course.code} — {course.title}</span>
                </label>
              ))}
            </div>
          </Field>
          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={busy || form.courseIds.length < 1}>{busy ? "Saving…" : editing ? "Update program" : "Create program"}</button>
            {editing ? <button type="button" className="btn-ghost" onClick={() => { setEditing(null); setForm(blank); }}>Cancel</button> : null}
          </div>
        </form>
      ) : null}

      {canManage ? (
        <div className="site-form" style={{ marginTop: 18 }}>
          <h3>Issue a program award</h3>
          <div className="form-grid">
            <Field label="Program" required>
              <select className={inputClass} value={selectedProgram} onChange={(e) => setSelectedProgram(e.target.value)} required>
                <option value="">Select program</option>
                {programs.map((program) => <option key={program._id} value={program._id}>{program.code} — {program.title}</option>)}
              </select>
            </Field>
            <Field label="Learner" required>
              <select className={inputClass} value={awardLearner} onChange={(e) => setAwardLearner(e.target.value)} required>
                <option value="">Select learner</option>
                {learners.map((learner) => <option key={learner._id} value={learner._id}>{fullName({ ...learner, lastName: learner.lastName || "" })} ({learner.admissionNo || "external"})</option>)}
              </select>
            </Field>
            <Field label="Award number"><input className={inputClass} value={awardNo} onChange={(e) => setAwardNo(e.target.value)} placeholder="PC-000123" /></Field>
          </div>
          <button type="button" className="btn-dark" disabled={busy} onClick={() => void issueAward()}>{busy ? "Issuing…" : "Issue program award"}</button>
        </div>
      ) : null}

      {awards.length ? (
        <div className="table-scroll" style={{ marginTop: 18 }}>
          <table className="reg">
            <thead><tr><th>Award No</th><th>Program</th>{!isStudent ? <th>Learner</th> : null}<th>Issued</th></tr></thead>
            <tbody>
              {awards.map((award) => (
                <tr key={award._id}>
                  <td className="num">{award.awardNo}</td>
                  <td>{award.programId?.title || "Program"}</td>
                  {!isStudent ? <td>{award.studentId ? fullName({ ...award.studentId, lastName: award.studentId.lastName || "" }) : "—"}</td> : null}
                  <td>{new Date(award.issueDate).toLocaleDateString("en-GB")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Panel>
  );
}

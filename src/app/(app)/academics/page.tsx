"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState, Field, Hero, Panel, inputClass } from "@/components/ui";

type Sub = { _id: string; name: string; code?: string };
type Cls = { _id: string; name: string; section: string; subjects?: Sub[] };
type Unit = { no: number; title: string; idea?: string; topics: string[]; term: "first" | "second"; weekFrom: number; weekTo: number; status: "pending" | "teaching" | "done" };
type Syl = { _id?: string; classId: string; subjectId: string; academicYear: string; title: string; totalWeeks: number; units: Unit[]; notes?: string; published?: boolean; note?: string };
type PaperQ = { text: string; options?: string[]; answer?: string; marks: number; source: string };
type Paper = { school: string; className: string; subject: string; term: string; minutes: number; totalMarks: number; seed: number; fromBank: number; generated: number; sections: { title: string; instructions: string; questions: PaperQ[] }[] };
type Plan = { topic: string; className: string; subject: string; minutes: number; unit: string; objectives: string[]; materials: string[]; steps: { min: number; title: string; detail: string }[]; assessment: string[]; answers: string[]; homework: string; differentiation: string };
type DRow = { subjectId: string; subject: string; date: string; day: string; startTime: string; endTime: string };
type Q = { _id: string; type: string; text: string; options?: string[]; answer?: string; marks: number; unit?: string; subjectId?: { name: string }; classId?: { name: string; section: string } };
type Cov = { id: string; className: string; subject: string; done: number; total: number; due: number; behind: number; current: string };
type Tutor = { top?: { unit: { title: string; idea: string; topics: string[] }; family: string; band: string }; also: { unit: { title: string }; family: string; band: string }[]; practice: { q: string; a: string }[]; lectures: { _id: string; title: string; recordingUrl?: string; meetingUrl?: string }[]; materials: { _id: string; title: string; url: string }[]; bank: { _id: string; text: string; answer?: string }[] };

const TABS = [
  ["syllabus", "Syllabus"],
  ["lesson", "Lesson plan"],
  ["paper", "Paper maker"],
  ["datesheet", "Date sheet"],
  ["bank", "Question bank"],
  ["tutor", "Ask the teacher"],
] as const;
type Tab = (typeof TABS)[number][0];

const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function printHtml(title: string, body: string) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:28px;font-size:13px;line-height:1.5}
    h1{font-size:18px;text-align:center;margin:0}h2{font-size:14px;margin:18px 0 6px;border-bottom:1px solid #999;padding-bottom:3px}
    .meta{display:flex;justify-content:space-between;border:1px solid #999;padding:6px 10px;margin:10px 0}
    ol{padding-left:22px}li{margin:6px 0}.opts{display:flex;gap:18px;flex-wrap:wrap;margin-top:3px}
    table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:5px 7px;text-align:left;vertical-align:top}
    .small{font-size:11px;color:#555}@media print{button{display:none}}
  </style></head><body>${body}<script>setTimeout(()=>print(),300)</script></body></html>`);
  w.document.close();
}

async function api<T>(body: unknown): Promise<T> {
  const res = await fetch("/api/academics", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed");
  return data as T;
}

/**
 * Academics: syllabus drafting and progress, lesson plans, question papers with answer keys,
 * date sheets, the question bank and a tutor — all worked out inside the system.
 */
export default function AcademicsPage() {
  const [syllabusRefresh, setSyllabusRefresh] = useState(0);
  const [tab, setTab] = useState<Tab>("syllabus");
  const [classes, setClasses] = useState<Cls[]>([]);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const [q0, setQ0] = useState<URLSearchParams | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const t = q.get("tab") as Tab | null;
    if (t && TABS.some(([k]) => k === t)) setTab(t);
    if (q.get("classId")) setClassId(q.get("classId")!);
    if (q.get("subjectId")) setSubjectId(q.get("subjectId")!);
    setQ0(q);
    fetch("/api/classes").then((r) => r.json()).then((d) => setClasses(d.classes || [])).catch(() => setClasses([]));
  }, []);

  const cls = classes.find((c) => c._id === classId);
  const subjects = cls?.subjects || [];

  const run = useCallback(async <T,>(fn: () => Promise<T>) => {
    setErr("");
    setOk("");
    setBusy(true);
    try {
      return await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);

  const picker = (needSubject = true) => (
    <>
      <Field label="Class">
        <select className={inputClass} value={classId} onChange={(e) => { setClassId(e.target.value); setSubjectId(""); }}>
          <option value="">Select class</option>
          {classes.map((c) => <option key={c._id} value={c._id}>{c.name}{c.section ? `-${c.section}` : ""}</option>)}
        </select>
      </Field>
      {needSubject ? (
        <Field label="Subject">
          <select className={inputClass} value={subjectId} onChange={(e) => setSubjectId(e.target.value)} disabled={!classId}>
            <option value="">{classId && !subjects.length ? "No subjects in this class" : "Select subject"}</option>
            {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
        </Field>
      ) : null}
    </>
  );

  return (
    <>
      <Hero title="Academics" subtitle="Syllabus, lesson plans, papers, date sheets and a tutor — prepared by the system from your classes, subjects and question bank" />
      <div className="tabs">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" className={`tab${tab === k ? " active" : ""}`} onClick={() => { setTab(k); setErr(""); setOk(""); }}>{l}</button>
        ))}
      </div>
      {err ? <div className="alert err">{err}</div> : null}
      {ok ? <div className="alert ok">{ok}</div> : null}
      {tab === "syllabus" && <Panel title="Starter syllabuses" exportable={false}>
        <button className="btn-ghost" type="button" disabled={busy} onClick={async () => {
          const result = await run(() => api<{ created: number; skipped: number; gaps: string[]; year: string }>({ action: "seed-class-syllabi" }));
          if (result) {
            setOk(result.year + " · " + result.created + " added, " + result.skipped + " already saved." +
              (result.gaps.length ? " Needs syllabus material: " + result.gaps.join("; ") : ""));
            setSyllabusRefresh((value) => value + 1);
          }
        }}>Add missing starter syllabuses</button>
      </Panel>}
      {tab === "syllabus" ? <SyllabusTab key={syllabusRefresh} picker={picker} classId={classId} subjectId={subjectId} run={run} busy={busy} setOk={setOk} /> : null}
      {tab === "lesson" ? <LessonTab key={classId + ":" + subjectId} picker={picker} classId={classId} subjectId={subjectId} run={run} busy={busy} q0={q0} /> : null}
      {tab === "paper" ? <PaperTab key={classId + ":" + subjectId} picker={picker} classId={classId} subjectId={subjectId} run={run} busy={busy} q0={q0} /> : null}
      {tab === "datesheet" ? <DateSheetTab picker={picker} classId={classId} run={run} busy={busy} setOk={setOk} q0={q0} /> : null}
      {tab === "bank" ? <BankTab picker={picker} classId={classId} subjectId={subjectId} run={run} busy={busy} setOk={setOk} /> : null}
      {tab === "tutor" ? <TutorTab key={classId + ":" + subjectId} picker={picker} classId={classId} subjectId={subjectId} run={run} busy={busy} /> : null}
    </>
  );
}

type Common = { picker: (needSubject?: boolean) => React.ReactNode; run: <T>(fn: () => Promise<T>) => Promise<T | undefined>; busy: boolean };

function SyllabusTab({ picker, classId, subjectId, run, busy, setOk }: Common & { classId: string; subjectId: string; setOk: (s: string) => void }) {
  const [syl, setSyl] = useState<Syl | null>(null);
  const [saved, setSaved] = useState(false);
  const [cov, setCov] = useState<Cov[]>([]);

  const loadCov = useCallback(() => {
    fetch("/api/academics?kind=coverage").then((r) => r.json()).then((d) => setCov(d.coverage || [])).catch(() => setCov([]));
  }, []);
  useEffect(loadCov, [loadCov]);

  useEffect(() => {
    if (!classId || !subjectId) {
      setSyl(null);
      return;
    }
    fetch(`/api/academics?kind=syllabi&classId=${classId}&subjectId=${subjectId}`).then((r) => r.json()).then((d) => {
      const s = d.syllabi?.[0];
      if (s) {
        setSyl({ ...s, classId, subjectId });
        setSaved(true);
      } else {
        setSyl(null);
        setSaved(false);
      }
    });
  }, [classId, subjectId]);

  async function draft() {
    const d = await run(() => api<Syl>({ action: "draft-syllabus", classId, subjectId }));
    if (d) {
      setSyl(d);
      setSaved(false);
    }
  }
  async function save(published = false) {
    if (!syl) return;
    const d = await run(() => api<{ syllabus: Syl }>({ action: "save-syllabus", ...syl, classId, subjectId, published }));
    if (d) {
      setSyl({ ...d.syllabus, classId, subjectId });
      setSaved(true);
      setOk(published ? "Syllabus and notes published to this class." : "Syllabus draft saved.");
      loadCov();
    }
  }
  async function setStatus(no: number, status: Unit["status"]) {
    if (!syl) return;
    setSyl({ ...syl, units: syl.units.map((u) => (u.no === no ? { ...u, status } : u)) });
    if (saved && syl._id) await run(() => api({ action: "unit-status", id: syl._id, no, status })).then(loadCov);
  }
  const edit = (i: number, patch: Partial<Unit>) => syl && setSyl({ ...syl, units: syl.units.map((u, j) => (j === i ? { ...u, ...patch } : u)) });

  function print() {
    if (!syl) return;
    printHtml(syl.title, `<h1>${esc(syl.title)}</h1><p style="text-align:center" class="small">Academic year ${esc(syl.academicYear)} · ${syl.units.length} units · ${syl.totalWeeks} weeks</p>
      <table><tr><th>#</th><th>Unit</th><th>Topics</th><th>Term</th><th>Weeks</th><th>Status</th></tr>${syl.units.map((u) => `<tr><td>${u.no}</td><td><b>${esc(u.title)}</b>${u.idea ? `<div class="small">${esc(u.idea)}</div>` : ""}</td><td>${esc(u.topics.join(", "))}</td><td>${u.term}</td><td>${u.weekFrom}–${u.weekTo}</td><td>${u.status}</td></tr>`).join("")}</table>`);
  }

  return (
    <>
      <Panel title="Class & subject" exportable={false}>
        <div className="form-grid">{picker()}</div>
        <div className="row-actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn-primary" disabled={!classId || !subjectId || busy} onClick={draft}>{syl ? "Re-draft from curriculum" : "Draft syllabus"}</button>
          {syl ? <button type="button" className="btn-ghost" disabled={busy} onClick={() => save()}>Save draft</button> : null}
          {syl ? <button type="button" className="btn-ghost" onClick={print}>Print</button> : null}
        </div>
      </Panel>
      {syl ? (
        <Panel title={syl.title} meta={`${syl.units.filter((u) => u.status === "done").length}/${syl.units.length} DONE${saved ? "" : " · NOT SAVED"}`}>
          <Field label="Teacher notes"><textarea className={inputClass} rows={5} value={syl.notes || ""} onChange={(e) => setSyl({ ...syl, notes: e.target.value })} /></Field>
          <button type="button" className="btn-primary" disabled={busy} onClick={() => save(true)}>Publish syllabus and notes</button>
          {syl.published && <p>Published to this class.</p>}
          {syl.note && !saved ? <div className="alert warn">{syl.note}</div> : null}
          <div style={{ overflowX: "auto" }}>
            <table className="reg">
              <thead><tr><th>#</th><th>Unit</th><th>Topics (comma separated)</th><th>Term</th><th>Weeks</th><th>Status</th><th /></tr></thead>
              <tbody>
                {syl.units.map((u, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td><input className={inputClass} value={u.title} onChange={(e) => edit(i, { title: e.target.value })} /></td>
                    <td><textarea className={inputClass} rows={2} value={u.topics.join(", ")} onChange={(e) => edit(i, { topics: e.target.value.split(",").map((t) => t.trim()) })} /></td>
                    <td><select className={inputClass} value={u.term} onChange={(e) => edit(i, { term: e.target.value as Unit["term"] })}><option value="first">First</option><option value="second">Second</option></select></td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <input className={inputClass} style={{ width: 54 }} type="number" value={u.weekFrom} onChange={(e) => edit(i, { weekFrom: Number(e.target.value) })} />–
                      <input className={inputClass} style={{ width: 54 }} type="number" value={u.weekTo} onChange={(e) => edit(i, { weekTo: Number(e.target.value) })} />
                    </td>
                    <td><select className={inputClass} value={u.status} onChange={(e) => setStatus(u.no, e.target.value as Unit["status"])}><option value="pending">Pending</option><option value="teaching">Teaching</option><option value="done">Done</option></select></td>
                    <td><button type="button" className="link-btn danger" onClick={() => setSyl({ ...syl, units: syl.units.filter((_, j) => j !== i) })}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className="link-btn" style={{ marginTop: 8 }} onClick={() => setSyl({ ...syl, units: [...syl.units, { no: syl.units.length + 1, title: "New unit", topics: [], term: "second", weekFrom: syl.totalWeeks - 4, weekTo: syl.totalWeeks - 3, status: "pending" }] })}>+ Add unit</button>
        </Panel>
      ) : classId && subjectId ? <Panel exportable={false}><EmptyState message="No syllabus saved for this class and subject. Press Draft syllabus." /></Panel> : null}
      <Panel title="Syllabus progress (this year)" meta={`${cov.length} SAVED`}>
        {!cov.length ? <EmptyState message="No syllabus saved yet." /> : (
          <table className="reg">
            <thead><tr><th>Class</th><th>Subject</th><th>Done</th><th>Should be done by now</th><th>Now teaching</th></tr></thead>
            <tbody>{cov.map((c) => <tr key={c.id}><td>{c.className}</td><td>{c.subject}</td><td>{c.done}/{c.total}</td><td style={{ color: c.behind ? "var(--red)" : undefined }}>{c.due}{c.behind ? ` (${c.behind} behind)` : ""}</td><td>{c.current}</td></tr>)}</tbody>
          </table>
        )}
      </Panel>
    </>
  );
}

function SavedWork<T>({ kind, classId, subjectId, content, onOpen, busy }: {
  kind: "lesson" | "paper"; classId: string; subjectId: string; content: T | null;
  onOpen: (content: T) => void; busy: boolean;
}) {
  type Saved = { _id: string; title: string; content: T };
  const [records, setRecords] = useState<Saved[]>([]);
  const [selected, setSelected] = useState("");
  const [opened, setOpened] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!classId || !subjectId) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ kind, classId, subjectId });
    void fetch("/api/academics/artifacts?" + query, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) setRecords(data.records);
      }).catch(() => {
        if (!controller.signal.aborted) setNotice("Could not load saved work.");
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [kind, classId, subjectId]);

  async function save(id?: string) {
    setSaving(true);
    try {
      const response = await fetch("/api/academics/artifacts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, kind, classId, subjectId, content }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save.");
      const saved: Saved = data.record;
      setRecords((previous) => [saved, ...previous.filter((item) => item._id !== saved._id)]);
      setSelected(saved._id);
      setOpened(saved._id);
      setNotice("Saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    setSaving(true);
    try {
      const response = await fetch("/api/academics/artifacts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publish: opened, classId, subjectId }),
      });
      const data = await response.json();
      setNotice(response.ok ? "Saved paper published to this class." : data.error || "Could not publish.");
    } catch {
      setNotice("Could not publish.");
    } finally {
      setSaving(false);
    }
  }

  const [attempts, setAttempts] = useState<{ studentId: string; studentName?: string; answers: string[]; obtainedMarks?: number; autoMarkedTotal?: number; pendingReview?: number; manualMarks?: number; finalMarks?: number; reviewNote?: string; checkedScript?: { name: string; size: number; uploadedAt: string } }[]>();
  const [insights, setInsights] = useState<{ submitted: number; objective: { section: string; question: string; marks: number; correct: number; attempts: number; percent: number; reteach: boolean }[]; weakTopics: { section: string; question: string; percent: number }[] }>();
  async function reviewSubmissions() {
    setSaving(true);
    try {
      const query = new URLSearchParams({ kind, classId, subjectId, attempts: opened });
      const response = await fetch("/api/academics/artifacts?" + query);
      if (!response.ok) throw new Error();
      setAttempts((await response.json()).attempts);
    } catch {
      setNotice("Could not load submissions.");
    } finally {
      setSaving(false);
    }
  }

  async function loadInsights() {
    setSaving(true);
    try {
      const query = new URLSearchParams({ kind, classId, subjectId, insights: opened });
      const response = await fetch("/api/academics/artifacts?" + query);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load analysis.");
      setInsights(data);
      setNotice(data.weakTopics?.length ? `${data.weakTopics.length} topic(s) need reteaching.` : "No weak objective topic found from submitted papers.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not load analysis."); }
    finally { setSaving(false); }
  }

  async function reviewAttempt(studentId: string, current = 0) {
    const value = window.prompt("Manual marks for descriptive answers", String(current));
    if (value === null) return;
    const manualMarks = Number(value);
    if (!Number.isFinite(manualMarks) || manualMarks < 0) { setNotice("Enter a valid non-negative mark."); return; }
    const reviewNote = window.prompt("Optional teacher feedback", "") || "";
    setSaving(true);
    try {
      const response = await fetch("/api/academics/artifacts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ review: opened, studentId, classId, subjectId, manualMarks, reviewNote }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save review.");
      setAttempts((currentAttempts) => currentAttempts?.map((attempt) => attempt.studentId === studentId ? { ...attempt, manualMarks, finalMarks: data.finalMarks, reviewNote, pendingReview: 0 } : attempt));
      setNotice("Teacher review saved. Final marks are ready for the result workflow.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not save review."); }
    finally { setSaving(false); }
  }

  async function uploadCheckedScript(studentId: string, file: File) {
    setSaving(true);
    try {
      const body = new FormData();
      body.append("paperId", opened); body.append("studentId", studentId); body.append("classId", classId); body.append("subjectId", subjectId); body.append("file", file);
      const response = await fetch("/api/academics/artifacts/script", { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not upload checked script.");
      setAttempts((currentAttempts) => currentAttempts?.map((attempt) => attempt.studentId === studentId ? { ...attempt, checkedScript: data.checkedScript } : attempt));
      setNotice("Checked paper attached to this student's submission.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not upload checked script."); }
    finally { setSaving(false); }
  }

  async function postReviewedMarks() {
    setSaving(true);
    try {
      const response = await fetch("/api/academics/artifacts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postResults: opened, classId, subjectId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not post results.");
      setNotice(`${data.students} reviewed result(s) posted to Exams & Results.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not post results."); }
    finally { setSaving(false); }
  }

  const chosen = records.find((item) => item._id === selected);
  return <div className="row-actions" style={{ marginTop: 12 }}>
    <select aria-label="Saved work" className={inputClass} value={selected} onChange={(e) => setSelected(e.target.value)} disabled={saving || busy}>
      <option value="">Select saved work</option>
      {records.map((item) => <option key={item._id} value={item._id}>{item.title}</option>)}
    </select>
    <button type="button" className="btn-ghost" disabled={!chosen || saving || busy} onClick={() => {
      if (!chosen) return;
      onOpen(chosen.content);
      setOpened(chosen._id);
      setAttempts(undefined);
      setInsights(undefined);
      setNotice("");
    }}>Open saved</button>
    <button type="button" className="btn-ghost" disabled={!content || saving || loading || busy || !classId || !subjectId} onClick={() => save()}>Save as new</button>
    {opened && <button type="button" className="btn-primary" disabled={!content || saving || busy} onClick={() => save(opened)}>Update saved</button>}
    {kind === "paper" && opened && <button type="button" className="btn-ghost" disabled={saving || busy} onClick={publish}>Publish saved paper online</button>}
    {kind === "paper" && opened && <button type="button" className="btn-ghost" disabled={saving || busy} onClick={reviewSubmissions}>Review submissions</button>}
    {kind === "paper" && opened && <button type="button" className="btn-ghost" disabled={saving || busy} onClick={loadInsights}>AI learning analysis</button>}
    {kind === "paper" && opened && attempts?.some((attempt) => attempt.finalMarks !== undefined) && <button type="button" className="btn-primary" disabled={saving || busy} onClick={() => void postReviewedMarks()}>Post reviewed marks to Exams</button>}
    <span role="status">{notice}</span>
    {attempts && <div style={{ width: "100%" }}>
      {attempts.length ? attempts.map((attempt) => <details key={attempt.studentId}>
        <summary>{attempt.studentName || "Student"}{attempt.finalMarks !== undefined ? ` · Final: ${attempt.finalMarks}` : ""}</summary>
        {attempt.obtainedMarks !== undefined && <p>Objective marks: {attempt.obtainedMarks} / {attempt.autoMarkedTotal}. Pending review: {attempt.pendingReview}.</p>}
        <ol>{attempt.answers.map((answer, index) => <li key={index}>{answer || "Unanswered"}</li>)}</ol>
        <button type="button" className="btn-primary" disabled={saving} onClick={() => void reviewAttempt(attempt.studentId, attempt.manualMarks || 0)}>Add / update descriptive marks</button>
        <label className="btn-ghost" style={{ marginLeft: 8, display: "inline-block", cursor: "pointer" }}>Attach checked PDF / image<input type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp" disabled={saving} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void uploadCheckedScript(attempt.studentId, file); }} /></label>
        {attempt.checkedScript && <a style={{ marginLeft: 8 }} target="_blank" rel="noreferrer" href={`/api/academics/artifacts/script?paperId=${opened}&studentId=${attempt.studentId}&classId=${classId}&subjectId=${subjectId}`}>Open attached checked paper: {attempt.checkedScript.name}</a>}
      </details>) : <p>No submissions yet.</p>}
    </div>}
    {insights && <div style={{ width: "100%" }}><h4>Learning analysis · {insights.submitted} submission(s)</h4>
      {!insights.objective.length ? <p>No objective questions are available for automatic analysis.</p> : <table className="reg"><thead><tr><th>Section</th><th>Question</th><th>Correct</th><th>Class performance</th><th>Action</th></tr></thead><tbody>{insights.objective.map((item, index) => <tr key={index}><td>{item.section}</td><td>{item.question}</td><td>{item.correct}/{item.attempts}</td><td>{item.percent}%</td><td>{item.reteach ? "Reteach in next lesson" : "On track"}</td></tr>)}</tbody></table>}
    </div>}
  </div>;
}

function LessonTab({ picker, classId, subjectId, run, busy, q0 }: Common & { classId: string; subjectId: string; q0: URLSearchParams | null }) {
  const [topic, setTopic] = useState("");
  const [minutes, setMinutes] = useState(40);
  const [planVersion, setPlanVersion] = useState(0);
  const [plan, setPlan] = useState<Plan | null>(null);
  const make = useCallback(async (t = topic) => {
    const p = await run(() => api<Plan>({ action: "lesson", topic: t, classId: classId || undefined, subjectId: subjectId || undefined, minutes }));
    if (p) { setPlan(p); setPlanVersion((version) => version + 1); }
  }, [topic, classId, subjectId, minutes, run]);
  useEffect(() => {
    const t = q0?.get("topic");
    if (t) {
      setTopic(t);
      void make(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q0]);
  function print() {
    if (!plan) return;
    printHtml(`Lesson plan — ${plan.topic}`, `<h1>Lesson Plan</h1><div class="meta"><span><b>Topic:</b> ${esc(plan.topic)}</span><span><b>Class:</b> ${esc(plan.className || "—")}</span><span><b>Subject:</b> ${esc(plan.subject || "—")}</span><span><b>Time:</b> ${plan.minutes} min</span></div>
      <h2>Objectives</h2><ol>${plan.objectives.map((o) => `<li>${esc(o)}</li>`).join("")}</ol>
      <h2>Materials</h2><p>${esc(plan.materials.join(" · "))}</p>
      <h2>Steps</h2><table><tr><th>Min</th><th>Step</th><th>Teacher / students do</th></tr>${plan.steps.map((s) => `<tr><td>${s.min}</td><td>${esc(s.title)}</td><td>${esc(s.detail)}</td></tr>`).join("")}</table>
      <h2>Assessment</h2><ol>${plan.assessment.map((a) => `<li>${esc(a)}</li>`).join("")}</ol>${plan.answers.length ? `<p class="small">Answers: ${esc(plan.answers.join(" | "))}</p>` : ""}
      <h2>Homework</h2><p>${esc(plan.homework)}</p><h2>Differentiation</h2><p>${esc(plan.differentiation)}</p>`);
  }
  return (
    <>
      <Panel title="Lesson plan" exportable={false}>
        <div className="form-grid">
          <Field label="Topic" required><input className={inputClass} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Photosynthesis, Fractions, Active and passive voice" /></Field>
          <Field label="Minutes"><input className={inputClass} type="number" min={20} max={120} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} /></Field>
          {picker()}
        </div>
        <div className="row-actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn-primary" disabled={topic.trim().length < 3 || busy} onClick={() => make()}>Make lesson plan</button>
          {plan ? <button type="button" className="btn-ghost" onClick={print}>Print</button> : null}
        </div>
        {classId && subjectId && <SavedWork key={planVersion} kind="lesson" classId={classId} subjectId={subjectId} content={plan} onOpen={setPlan} busy={busy} />}
      </Panel>
      {plan ? (
        <Panel title={`${plan.topic}${plan.className ? ` — ${plan.className}` : ""}`} meta={`${plan.minutes} MIN${plan.unit ? ` · ${plan.unit.toUpperCase()}` : ""}`}>
          <Field label="Lesson title"><input className={inputClass} value={plan.topic} onChange={(e) => setPlan({ ...plan, topic: e.target.value })} /></Field>
          {(["objectives", "materials", "assessment", "answers"] as const).map((field) =>
            <Field key={field} label={field[0].toUpperCase() + field.slice(1)}>
              <textarea className={inputClass} value={plan[field].join("\n")} onChange={(e) => setPlan({ ...plan, [field]: e.target.value.split("\n") })} />
            </Field>
          )}
          {plan.steps.map((step, index) => <Field key={index} label={"Lesson step " + (index + 1)}>
            <input aria-label="Step minutes" type="number" min={0} className={inputClass} value={step.min} onChange={(e) => setPlan({ ...plan, steps: plan.steps.map((item, i) => i === index ? { ...item, min: Number(e.target.value) } : item) })} />
            <input aria-label="Step title" className={inputClass} value={step.title} onChange={(e) => setPlan({ ...plan, steps: plan.steps.map((item, i) => i === index ? { ...item, title: e.target.value } : item) })} />
            <textarea aria-label="Step instructions" className={inputClass} value={step.detail} onChange={(e) => setPlan({ ...plan, steps: plan.steps.map((item, i) => i === index ? { ...item, detail: e.target.value } : item) })} />
          </Field>)}
          <Field label="Homework"><textarea className={inputClass} value={plan.homework} onChange={(e) => setPlan({ ...plan, homework: e.target.value })} /></Field>
          <Field label="Differentiation"><textarea className={inputClass} value={plan.differentiation} onChange={(e) => setPlan({ ...plan, differentiation: e.target.value })} /></Field>
        </Panel>
      ) : null}
    </>
  );
}

function PaperTab({ picker, classId, subjectId, run, busy, q0 }: Common & { classId: string; subjectId: string; q0: URLSearchParams | null }) {
  const [marks, setMarks] = useState("");
  const [term, setTerm] = useState("Monthly Test");
  const [mix, setMix] = useState({ mcq: "", short: "", long: "" });
  const [paperVersion, setPaperVersion] = useState(0);
  const [paper, setPaper] = useState<Paper | null>(null);
  const make = useCallback(async (seed?: number) => {
    const p = await run(() => api<Paper>({ action: "paper", classId, subjectId, totalMarks: Number(marks) || undefined, term, seed, mcq: mix.mcq === "" ? undefined : Number(mix.mcq), short: mix.short === "" ? undefined : Number(mix.short), long: mix.long === "" ? undefined : Number(mix.long) }));
    if (p) { setPaper(p); setPaperVersion((version) => version + 1); }
  }, [classId, subjectId, marks, term, mix, run]);
  useEffect(() => {
    if (q0?.get("tab") === "paper" && q0.get("classId") && q0.get("subjectId")) {
      if (q0.get("marks")) setMarks(q0.get("marks")!);
      void make(Number(q0.get("seed")) || undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q0]);
  function print(withKey: boolean) {
    if (!paper) return;
    let n = 0;
    const body = paper.sections.map((s) => `<h2>${esc(s.title)}</h2><p class="small">${esc(s.instructions)}</p><ol start="${n + 1}">${s.questions.map((q) => { n++; return `<li>${esc(q.text).replace(/\n/g, "<br>")}${q.options ? `<div class="opts">${q.options.map((o, i) => `<span>(${"abcd"[i] || i + 1}) ${esc(o)}</span>`).join("")}</div>` : ""}${withKey ? `<div class="small"><b>Answer:</b> ${esc(q.answer || "Teacher to mark")}</div>` : ""}</li>`; }).join("")}</ol>`).join("");
    printHtml(`${paper.subject} ${paper.className}${withKey ? " — answer key" : ""}`, `<h1>${esc(paper.school)}</h1><p style="text-align:center"><b>${esc(paper.term)}${withKey ? " — ANSWER KEY" : ""}</b></p>
      <div class="meta"><span><b>Class:</b> ${esc(paper.className)}</span><span><b>Subject:</b> ${esc(paper.subject)}</span><span><b>Time:</b> ${paper.minutes} min</span><span><b>Total marks:</b> ${paper.totalMarks}</span></div>
      ${withKey ? "" : `<div class="meta"><span>Name: ____________________</span><span>Roll no: ________</span><span>Marks obtained: ______</span></div>`}${body}`);
  }
  return (
    <>
      <Panel title="Paper maker" exportable={false}>
        <div className="form-grid">
          {picker()}
          <Field label="Exam / test name"><input className={inputClass} value={term} onChange={(e) => setTerm(e.target.value)} /></Field>
          <Field label="Total marks (blank = automatic)"><input className={inputClass} type="number" value={marks} onChange={(e) => setMarks(e.target.value)} /></Field>
          <Field label="MCQs"><input className={inputClass} type="number" min={0} placeholder="auto" value={mix.mcq} onChange={(e) => setMix({ ...mix, mcq: e.target.value })} /></Field>
          <Field label="Short questions"><input className={inputClass} type="number" min={0} placeholder="auto" value={mix.short} onChange={(e) => setMix({ ...mix, short: e.target.value })} /></Field>
          <Field label="Long questions"><input className={inputClass} type="number" min={0} placeholder="auto" value={mix.long} onChange={(e) => setMix({ ...mix, long: e.target.value })} /></Field>
        </div>
        <div className="row-actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn-primary" disabled={!classId || !subjectId || busy} onClick={() => make()}>{paper ? "Make another version" : "Make paper"}</button>
          {paper ? <><button type="button" className="btn-ghost" onClick={() => print(false)}>Print paper</button><button type="button" className="btn-ghost" onClick={() => print(true)}>Print answer key</button></> : null}
        </div>
        <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Questions come from your Question bank first (and the saved syllabus); the rest are written by the system. Maths questions are calculated with answers.</p>
        {classId && subjectId && <SavedWork key={paperVersion} kind="paper" classId={classId} subjectId={subjectId} content={paper} onOpen={setPaper} busy={busy} />}
      </Panel>
      {paper ? (
        <Panel title={`${paper.subject} — ${paper.className}`} meta={`${paper.totalMarks} MARKS · ${paper.fromBank} FROM BANK · ${paper.generated} GENERATED`}>
          {paper.sections.map((s, i) => (
            <div key={i} style={{ marginBottom: 14 }}>
              <h4>{s.title}</h4>
              <div className="muted" style={{ fontSize: 12 }}>{s.instructions}</div>
              <ol>{s.questions.map((q, j) => <li key={j} style={{ whiteSpace: "pre-line", margin: "6px 0" }}>{q.text}{q.options ? <div className="muted">{q.options.map((o, k) => `(${"abcd"[k]}) ${o}`).join("   ")}</div> : null}{q.answer ? <div style={{ fontSize: 11, color: "var(--jade)" }}>Answer: {q.answer}</div> : null}</li>)}</ol>
            </div>
          ))}
        </Panel>
      ) : null}
    </>
  );
}

function DateSheetTab({ picker, classId, run, busy, setOk, q0 }: Common & { classId: string; setOk: (s: string) => void; q0: URLSearchParams | null }) {
  const [start, setStart] = useState(() => new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10));
  const [gap, setGap] = useState(1);
  const [skipFriday, setSkipFriday] = useState(false);
  const [times, setTimes] = useState({ startTime: "08:30", endTime: "11:00" });
  const [sheet, setSheet] = useState<{ classId: string; className: string; rows: DRow[] } | null>(null);
  useEffect(() => {
    if (q0?.get("start")) setStart(q0.get("start")!);
  }, [q0]);
  async function draft() {
    const d = await run(() => api<{ classId: string; className: string; rows: DRow[] }>({ action: "draft-datesheet", classId, start, gapDays: gap, skipFriday, ...times }));
    if (d) setSheet(d);
  }
  async function save() {
    if (!sheet) return;
    const d = await run(() => api<{ filled: number }>({ action: "save-datesheet", classId: sheet.classId, rows: sheet.rows }));
    if (d) setOk(`Saved to Exam Center: ${d.filled} paper date(s) filled. Subjects that already had a date were not changed.`);
  }
  function print() {
    if (!sheet) return;
    printHtml(`Date sheet ${sheet.className}`, `<h1>Date Sheet — ${esc(sheet.className)}</h1><br><table><tr><th>Date</th><th>Day</th><th>Subject</th><th>Time</th></tr>${sheet.rows.map((r) => `<tr><td>${esc(r.date)}</td><td>${esc(r.day)}</td><td>${esc(r.subject)}</td><td>${esc(r.startTime)}–${esc(r.endTime)}</td></tr>`).join("")}</table>`);
  }
  return (
    <>
      <Panel title="Date sheet maker" exportable={false}>
        <div className="form-grid">
          {picker(false)}
          <Field label="First paper on"><input className={inputClass} type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Days between papers"><select className={inputClass} value={gap} onChange={(e) => setGap(Number(e.target.value))}><option value={1}>Every day</option><option value={2}>Every 2nd day</option><option value={3}>Every 3rd day</option></select></Field>
          <Field label="Starts at"><input className={inputClass} type="time" value={times.startTime} onChange={(e) => setTimes({ ...times, startTime: e.target.value })} /></Field>
          <Field label="Ends at"><input className={inputClass} type="time" value={times.endTime} onChange={(e) => setTimes({ ...times, endTime: e.target.value })} /></Field>
          <Field label="Fridays"><label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={skipFriday} onChange={(e) => setSkipFriday(e.target.checked)} /> No paper on Friday</label></Field>
        </div>
        <div className="row-actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn-primary" disabled={!classId || busy} onClick={draft}>Propose date sheet</button>
          {sheet ? <><button type="button" className="btn-ghost" disabled={busy} onClick={save}>Save to Exam Center</button><button type="button" className="btn-ghost" onClick={print}>Print</button></> : null}
        </div>
      </Panel>
      {sheet ? (
        <Panel title={`Date sheet — ${sheet.className}`} meta={`${sheet.rows.length} PAPERS`}>
          <table className="reg">
            <thead><tr><th>Date</th><th>Day</th><th>Subject</th><th>Time</th></tr></thead>
            <tbody>
              {sheet.rows.map((r, i) => (
                <tr key={r.subjectId}>
                  <td><input className={inputClass} type="date" value={r.date} onChange={(e) => setSheet({ ...sheet, rows: sheet.rows.map((x, j) => (j === i ? { ...x, date: e.target.value, day: new Date(`${e.target.value}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long" }) } : x)) })} /></td>
                  <td>{r.day}</td>
                  <td>{r.subject}</td>
                  <td>{r.startTime}–{r.endTime}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : null}
    </>
  );
}

function BankTab({ picker, classId, subjectId, run, busy, setOk }: Common & { classId: string; subjectId: string; setOk: (s: string) => void }) {
  const [list, setList] = useState<Q[]>([]);
  const empty = { type: "short", text: "", options: ["", "", "", ""], answer: "", marks: "", unit: "" };
  const [f, setF] = useState(empty);
  const load = useCallback(() => {
    const p = new URLSearchParams({ kind: "questions" });
    if (subjectId) p.set("subjectId", subjectId);
    if (classId) p.set("classId", classId);
    fetch(`/api/academics?${p}`).then((r) => r.json()).then((d) => setList(d.questions || [])).catch(() => setList([]));
  }, [classId, subjectId]);
  useEffect(load, [load]);
  async function add() {
    const d = await run(() => api({ action: "add-question", subjectId, classId: classId || undefined, ...f, marks: Number(f.marks) || undefined, options: f.type === "mcq" ? f.options : undefined }));
    if (d) {
      setF({ ...empty, type: f.type, unit: f.unit });
      setOk("Question added.");
      load();
    }
  }
  async function remove(id: string) {
    if (!confirm("Delete this question?")) return;
    await run(() => api({ action: "remove-question", id }));
    load();
  }
  const counts = useMemo(() => ({ mcq: list.filter((q) => q.type === "mcq").length, short: list.filter((q) => q.type === "short").length, long: list.filter((q) => q.type === "long").length }), [list]);
  return (
    <>
      <Panel title="Add a question" exportable={false}>
        <div className="form-grid">
          {picker()}
          <Field label="Type"><select className={inputClass} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="mcq">MCQ</option><option value="short">Short</option><option value="long">Long</option></select></Field>
          <Field label="Unit / chapter (optional)"><input className={inputClass} value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} /></Field>
          <Field label="Marks"><input className={inputClass} type="number" value={f.marks} placeholder={f.type === "mcq" ? "1" : f.type === "short" ? "2" : "5"} onChange={(e) => setF({ ...f, marks: e.target.value })} /></Field>
        </div>
        <div className="form-grid one" style={{ marginTop: 10 }}>
          <Field label="Question" required><textarea className={inputClass} rows={2} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></Field>
        </div>
        {f.type === "mcq" ? (
          <div className="form-grid" style={{ marginTop: 10 }}>
            {f.options.map((o, i) => <Field key={i} label={`Option ${"ABCD"[i]}`}><input className={inputClass} value={o} onChange={(e) => setF({ ...f, options: f.options.map((x, j) => (j === i ? e.target.value : x)) })} /></Field>)}
          </div>
        ) : null}
        <div className="form-grid one" style={{ marginTop: 10 }}>
          <Field label="Answer (for the answer key)"><input className={inputClass} value={f.answer} onChange={(e) => setF({ ...f, answer: e.target.value })} /></Field>
        </div>
        <button type="button" className="btn-primary" style={{ marginTop: 12 }} disabled={!subjectId || f.text.trim().length < 3 || busy} onClick={add}>Add question</button>
      </Panel>
      <Panel title="Question bank" meta={`${counts.mcq} MCQ · ${counts.short} SHORT · ${counts.long} LONG`}>
        {!list.length ? <EmptyState message={subjectId ? "No questions for this subject yet." : "Choose a class and subject, or add questions."} /> : (
          <table className="reg">
            <thead><tr><th>Type</th><th>Question</th><th>Answer</th><th>Marks</th><th>Subject</th><th /></tr></thead>
            <tbody>{list.map((q) => <tr key={q._id}><td>{q.type}</td><td>{q.text}{q.options ? <div className="muted" style={{ fontSize: 11 }}>{q.options.join(" / ")}</div> : null}</td><td>{q.answer || "—"}</td><td>{q.marks}</td><td>{q.subjectId?.name}{q.classId ? ` · ${q.classId.name}-${q.classId.section}` : ""}</td><td><button type="button" className="link-btn danger" onClick={() => remove(q._id)}>Delete</button></td></tr>)}</tbody>
          </table>
        )}
      </Panel>
    </>
  );
}

function TutorTab({ picker, classId, subjectId, run, busy }: Common & { classId: string; subjectId: string }) {
  const [topic, setTopic] = useState("");
  const [res, setRes] = useState<Tutor | null>(null);
  async function ask() {
    const d = await run(() => api<Tutor>({ action: "tutor", topic, classId, subjectId }));
    if (d) setRes(d);
  }
  return (
    <>
      <Panel title="Ask the teacher" exportable={false}>
        <div className="form-grid one">
          {picker()}
          <Field label="Topic"><input className={inputClass} value={topic} onChange={(e) => setTopic(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && topic.trim().length > 2) void ask(); }} placeholder="e.g. photosynthesis, fractions, two-nation theory, Ohm's law" /></Field>
        </div>
        <button type="button" className="btn-primary" style={{ marginTop: 12 }} disabled={topic.trim().length < 3 || busy} onClick={ask}>Explain</button>
        <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Uses the built-in curriculum notes plus this school&apos;s own lectures, materials and question bank. The ✦ Ask assistant can explain in more depth when the offline AI model is switched on.</p>
      </Panel>
      {res ? (
        <Panel title={res.top ? res.top.unit.title : "Nothing found in the curriculum notes"} meta={res.top ? `${res.top.family.toUpperCase()} · ${res.top.band.toUpperCase()}` : undefined}>
          {res.top ? (
            <>
              <p style={{ fontSize: 15 }}><b>Key idea:</b> {res.top.unit.idea}</p>
              <p><b>Sub-topics:</b> {res.top.unit.topics.join(", ")}</p>
              {res.also.length ? <p className="muted">Related: {res.also.map((a) => `${a.unit.title} (${a.family}, ${a.band})`).join(" · ")}</p> : null}
            </>
          ) : <EmptyState message="Add a lecture or material on this topic in Distance Learning so students can find it here." />}
          {res.practice.length ? <><h4>Practice</h4><ol>{res.practice.map((p, i) => <li key={i}>{p.q} <span className="muted">— answer: {p.a}</span></li>)}</ol></> : null}
          {res.bank.length ? <><h4>From the question bank</h4><ol>{res.bank.map((b) => <li key={b._id}>{b.text}{b.answer ? <span className="muted"> — {b.answer}</span> : null}</li>)}</ol></> : null}
          {res.lectures.length || res.materials.length ? (
            <>
              <h4>School lectures &amp; materials</h4>
              <ul>
                {res.lectures.map((l) => <li key={l._id}><a href={l.recordingUrl || l.meetingUrl || "/distance-learning"} target="_blank" rel="noreferrer">▶ {l.title}</a></li>)}
                {res.materials.map((m) => <li key={m._id}><a href={m.url} target="_blank" rel="noreferrer">📄 {m.title}</a></li>)}
              </ul>
            </>
          ) : null}
        </Panel>
      ) : null}
    </>
  );
}

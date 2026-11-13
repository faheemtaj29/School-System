"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState, Panel, inputClass } from "@/components/ui";

type Component = { key: string; label: string; maxMarks: number };
type Paper = { subject: { _id: string; name: string; code: string }; components: Component[]; totalMarks: number; passingMarks: number };
type SavedResult = { marks: Record<string, number>; absent: boolean; saved: boolean };
type StudentRow = { _id: string; name: string; admissionNo: string; rollNo: string; results: Record<string, SavedResult> };
type Register = {
  term: { name: string; academicYear: string; status: string };
  classLabel: string;
  papers: Paper[];
  students: StudentRow[];
};

const cellKey = (studentId: string, subjectId: string) => `${studentId}:${subjectId}`;

export function ResultRegister({
  termId,
  classes,
  reload,
}: {
  termId: string;
  classes: { classId: string; classLabel: string }[];
  reload: () => void;
}) {
  const [classId, setClassId] = useState("");
  const [register, setRegister] = useState<Register | null>(null);
  const [draft, setDraft] = useState<Record<string, Record<string, string>>>({});
  const [absent, setAbsent] = useState<Record<string, boolean>>({});
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    if (!termId || !classId) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/exams/center/register?termId=${encodeURIComponent(termId)}&classId=${encodeURIComponent(classId)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load result register");
      const sheet = data as Register;
      const nextDraft: Record<string, Record<string, string>> = {};
      const nextAbsent: Record<string, boolean> = {};
      for (const student of sheet.students) for (const paper of sheet.papers) {
        const key = cellKey(student._id, paper.subject._id);
        const result = student.results[paper.subject._id];
        nextDraft[key] = Object.fromEntries(Object.entries(result?.marks || {}).map(([part, value]) => [part, String(value)]));
        nextAbsent[key] = Boolean(result?.absent);
      }
      setRegister(sheet);
      setDraft(nextDraft);
      setAbsent(nextAbsent);
      setDirty(new Set());
    } catch (cause) {
      setRegister(null);
      setError((cause as Error).message);
    } finally {
      setLoading(false);
    }
  }, [termId, classId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const completed = useMemo(() => register?.students.reduce((count, student) =>
    count + register.papers.filter((paper) => student.results[paper.subject._id]?.saved).length, 0) || 0,
  [register]);
  const expected = (register?.students.length || 0) * (register?.papers.length || 0);

  function changeClass(value: string) {
    if (dirty.size && !window.confirm("Discard unsaved marks and switch class?")) return;
    setClassId(value);
    setRegister(null);
    setMessage("");
    setDirty(new Set());
  }

  function changeMark(studentId: string, subjectId: string, part: string, value: string) {
    const key = cellKey(studentId, subjectId);
    setDraft((current) => ({ ...current, [key]: { ...current[key], [part]: value } }));
    setDirty((current) => new Set(current).add(key));
    setMessage("");
  }

  function changeAbsent(studentId: string, subjectId: string, value: boolean) {
    const key = cellKey(studentId, subjectId);
    setAbsent((current) => ({ ...current, [key]: value }));
    setDirty((current) => new Set(current).add(key));
    setMessage("");
  }

  async function save() {
    if (!register || !dirty.size) return;
    setError("");
    setMessage("");
    const changes = [...dirty];
    for (const student of register.students) for (const paper of register.papers) {
      const key = cellKey(student._id, paper.subject._id);
      if (!dirty.has(key) || absent[key]) continue;
      const values = draft[key] || {};
      if (paper.components.some((part) => values[part.key] === "" || values[part.key] == null || !Number.isFinite(Number(values[part.key])) || Number(values[part.key]) < 0 || Number(values[part.key]) > part.maxMarks)) {
        setError(`${student.name} · ${paper.subject.name}: fill every obtained mark from 0 to its maximum, or mark absent.`);
        return;
      }
    }
    setBusy(true);
    let saved = 0;
    const remaining = new Set(changes);
    try {
      for (const paper of register.papers) {
        const entries = register.students.filter((student) => remaining.has(cellKey(student._id, paper.subject._id)))
          .map((student) => {
            const key = cellKey(student._id, paper.subject._id);
            return {
              studentId: student._id,
              marks: Object.fromEntries(paper.components.map((part) => [part.key, Number(draft[key]?.[part.key] || 0)])),
              absent: Boolean(absent[key]),
            };
          });
        if (!entries.length) continue;
        const response = await fetch("/api/exams/center/marks", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ termId, classId, subjectId: paper.subject._id, entries, reason: reason.trim() || undefined }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Could not save ${paper.subject.name}`);
        for (const entry of entries) remaining.delete(cellKey(entry.studentId, paper.subject._id));
        saved += entries.length;
        setDirty(new Set(remaining));
      }
      setReason("");
      await load();
      reload();
      setMessage(`Saved ${saved} result ${saved === 1 ? "cell" : "cells"} for ${register.term.name}.`);
    } catch (cause) {
      setError(`${(cause as Error).message}${saved ? ` · ${saved} cells were saved; retry the remaining ${remaining.size}.` : ""}`);
    } finally {
      setBusy(false);
    }
  }

  if (!termId) return <EmptyState message="Select an exam term first." />;
  if (!classes.length) return <EmptyState message="Create a date sheet for a class before entering result marks." />;

  return <div className="stack-lg">
    <Panel title="Class result register" meta={register ? `${register.term.academicYear} · ${register.term.name}` : "TERM MARKS"}>
      <div className="result-register-toolbar">
        <label className="field"><span>Class</span>
          <select className={inputClass} value={classId} onChange={(event) => changeClass(event.target.value)}>
            <option value="">Select class…</option>
            {classes.map((item) => <option value={item.classId} key={item.classId}>{item.classLabel}</option>)}
          </select>
        </label>
        {register ? <div className="result-register-progress"><strong>{completed}/{expected}</strong><span>results saved for this term</span></div> : null}
      </div>
      {loading ? <p>Loading students and subjects…</p> : null}
      {error ? <div className="alert err">{error}</div> : null}
      {message ? <div className="alert ok">{message}</div> : null}
      {register && !register.students.length ? <EmptyState message="No students are enrolled in this class." /> : null}
      {register?.students.length ? <>
        <p className="result-register-hint">Enter obtained marks in each subject. A blank result stays pending; 0 is a valid mark. Scroll sideways to see every subject.</p>
        <div className="table-scroll result-register-scroll">
          <table className="result-register-table">
            <thead><tr><th className="result-register-sticky">Roll</th><th className="result-register-sticky name">Student</th>
              {register.papers.map((paper) => <th key={paper.subject._id}><b>{paper.subject.name}</b><small>{paper.subject.code} · /{paper.totalMarks} · pass {paper.passingMarks}</small></th>)}
              <th>Saved</th>
            </tr></thead>
            <tbody>{register.students.map((student) => {
              const done = register.papers.filter((paper) => student.results[paper.subject._id]?.saved).length;
              return <tr key={student._id}>
                <td className="result-register-sticky">{student.rollNo || "—"}</td>
                <td className="result-register-sticky name"><strong>{student.name}</strong><small>{student.admissionNo}</small></td>
                {register.papers.map((paper) => {
                  const key = cellKey(student._id, paper.subject._id);
                  const result = student.results[paper.subject._id];
                  const got = paper.components.reduce((sum, part) => sum + (Number(draft[key]?.[part.key]) || 0), 0);
                  const entered = absent[key] || paper.components.every((part) => draft[key]?.[part.key] !== "" && draft[key]?.[part.key] != null);
                  return <td key={paper.subject._id} className={dirty.has(key) ? "result-register-dirty" : ""}>
                    <div className="result-register-cell">
                      {paper.components.map((part) => <label key={part.key}><span>{part.label} <small>/{part.maxMarks}</small></span>
                        <input type="number" min={0} max={part.maxMarks} step="0.5" className={inputClass} aria-label={`${student.name}, ${paper.subject.name}, ${part.label}`} value={draft[key]?.[part.key] ?? ""} disabled={Boolean(absent[key]) || busy} onChange={(event) => changeMark(student._id, paper.subject._id, part.key, event.target.value)} />
                      </label>)}
                      <div className="result-register-cell-foot"><label><input type="checkbox" checked={Boolean(absent[key])} disabled={busy} onChange={(event) => changeAbsent(student._id, paper.subject._id, event.target.checked)} /> Absent</label><strong>{entered ? `${absent[key] ? 0 : got}/${paper.totalMarks}` : "Pending"}</strong></div>
                      {result?.saved ? <small className="result-register-saved">Saved{dirty.has(key) ? " · edited" : ""}</small> : null}
                    </div>
                  </td>;
                })}
                <td><strong>{done}/{register.papers.length}</strong></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        {register.term.status === "closed" ? <label className="field result-register-reason"><span>Reason for correcting final results</span><input className={inputClass} value={reason} maxLength={300} onChange={(event) => setReason(event.target.value)} placeholder="Required when changing saved marks" /></label> : null}
        <div className="form-actions"><button type="button" className="btn-dark" disabled={busy || !dirty.size} onClick={save}>{busy ? "Saving…" : `Save ${dirty.size} result ${dirty.size === 1 ? "cell" : "cells"}`}</button><span className="result-register-hint">Term records remain available when you switch to another term or academic year.</span></div>
      </> : null}
    </Panel>
  </div>;
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { EmptyState, Panel, inputClass } from "@/components/ui";

type Term = { _id: string; name: string; academicYear: string; weightPercent: number; status: string };
type ClassOpt = { _id: string; name: string; section?: string };

type Final = {
  passPercent: number;
  terms: { _id: string; name: string; weight: number }[];
  cards: {
    student: { _id: string; name: string; rollNo: string };
    terms: { termId: string; percent: number | null }[];
    subjects: { subjectId: string; name: string; terms: { termId: string; max: number | null; obtained: number | null; absent: boolean }[] }[];
    percent: number;
    grade: string;
    position: number;
    result: string;
    pendingTerms: number;
  }[];
};

/** Annual result: the terms of a year combined by weight, with a printable sheet. */
export function FinalResult({ terms, classes }: { terms: Term[]; classes: ClassOpt[] }) {
  const years = useMemo(() => [...new Set(terms.map((t) => t.academicYear))].sort().reverse(), [terms]);
  const [year, setYear] = useState("");
  const [classId, setClassId] = useState("");
  const [data, setData] = useState<Final | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const selYear = year || years[0] || "";
  const selClass = classId || classes[0]?._id || "";
  const yearTerms = terms.filter((t) => t.academicYear === selYear);
  const weightTotal = yearTerms.filter((t) => t.status !== "draft").reduce((s, t) => s + t.weightPercent, 0);
  const readiness = new Map<string, { termId: string; subjectId: string; subject: string; missing: number; absent: number }>();
  for (const card of data?.cards ?? []) {
    for (const subject of card.subjects) {
      for (const paper of subject.terms) {
        if (paper.max == null || (!paper.absent && paper.obtained != null)) continue;
        const key = `${paper.termId}:${subject.subjectId}`;
        const item = readiness.get(key) ?? { termId: paper.termId, subjectId: subject.subjectId, subject: subject.name, missing: 0, absent: 0 };
        if (paper.absent) item.absent += 1;
        else item.missing += 1;
        readiness.set(key, item);
      }
    }
  }

  useEffect(() => {
    if (!selYear || !selClass) return;
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError("");
    fetch(`/api/exams/center/final?year=${encodeURIComponent(selYear)}&classId=${selClass}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "Could not load");
        if (live) setData(d as Final);
      })
      .catch((e: Error) => {
        if (live) {
          setData(null);
          setError(e.message);
        }
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [selYear, selClass]);

  if (!years.length) return <EmptyState message="Create exam terms first (Terms tab). Each term's weight % decides how much it counts in the final result." />;

  return (
    <Panel title="Final result — all terms combined" meta={`${weightTotal}% WEIGHT ASSIGNED`}>
      <div className="form-grid" style={{ marginBottom: 12 }}>
        <div className="field">
          <label>Academic year</label>
          <select className={inputClass} value={selYear} onChange={(e) => setYear(e.target.value)}>
            {years.map((y) => (<option key={y}>{y}</option>))}
          </select>
        </div>
        <div className="field">
          <label>Class</label>
          <select className={inputClass} value={selClass} onChange={(e) => setClassId(e.target.value)}>
            {classes.map((c) => (<option key={c._id} value={c._id}>{c.name}{c.section ? ` - ${c.section}` : ""}</option>))}
          </select>
        </div>
        <div className="field" style={{ alignSelf: "end" }}>
          <a
            className="btn btn-primary"
            href={`/print/final-result?year=${encodeURIComponent(selYear)}&classId=${selClass}`}
            target="_blank"
            rel="noreferrer"
          >
            Print final result sheet
          </a>
          <a
            className="btn btn-primary"
            style={{ marginLeft: 8 }}
            href={`/print/final-result?view=cards&year=${encodeURIComponent(selYear)}&classId=${selClass}`}
            target="_blank"
            rel="noreferrer"
          >
            Print result cards (term-wise)
          </a>
        </div>
      </div>
      {weightTotal !== 100 ? (
        <div className="alert err">
          Term weights add up to {weightTotal}%, not 100%. The final % is still the weighted average of the terms that have marks, but check the weights in the Terms tab.
        </div>
      ) : null}
      {error ? <div className="alert err">{error}</div> : null}
      {loading ? <p>Calculating…</p> : null}
      {data && !loading ? (
        <>
        {readiness.size ? (
          <details>
            <summary>Review missing marks and absences ({readiness.size} papers)</summary>
            <ul>{[...readiness.values()].map(item => (
              <li key={`${item.termId}:${item.subjectId}`}>
                {data.terms.find(term => term._id === item.termId)?.name} · {item.subject} · {item.missing} missing, {item.absent} absent
                {" · "}<a className="link-btn" href={`/exams?${new URLSearchParams({ tab: "marks", termId: item.termId, classId: selClass, subjectId: item.subjectId })}`}>Open Marks Entry</a>
              </li>
            ))}</ul>
          </details>
        ) : null}
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Roll</th>
                <th>Student</th>
                {data.terms.map((t) => (<th key={t._id} className="num">{t.name} ({t.weight}%)</th>))}
                <th className="num">Final %</th>
                <th>Grade</th>
                <th className="num">Pos.</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {data.cards.map((c) => (
                <tr key={c.student._id}>
                  <td>{c.student.rollNo}</td>
                  <td>{c.student.name}</td>
                  {c.terms.map((t) => (<td key={t.termId} className="num">{t.percent ?? "—"}</td>))}
                  <td className="num"><b>{c.percent}</b></td>
                  <td>{c.grade}</td>
                  <td className="num">{c.position || "—"}</td>
                  <td>{c.result}{c.pendingTerms ? ` (${c.pendingTerms} term pending)` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      ) : null}
    </Panel>
  );
}

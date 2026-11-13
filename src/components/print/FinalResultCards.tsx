"use client";

import { Fragment } from "react";
import { gradingScaleText } from "@/lib/gradingScale";
import { DocumentSigns, PrintShell, SchoolHead, fmtDate, usePrintData, type SchoolHeader, DocFoot } from "./PrintShell";

type Cell = {
  termId: string;
  percent: number | null;
  max: number | null;
  obtained: number | null;
  absent: boolean;
  components: { key: string; label: string; maxMarks: number; obtained: number | null }[];
};

type FinalCards = {
  school: SchoolHeader;
  academicYear: string;
  classLabel: string;
  boardClass?: boolean;
  passPercent: number;
  showGpa: boolean;
  terms: { _id: string; name: string; weight: number }[];
  cards: {
    student: { _id: string; name: string; fatherName?: string; admissionNo?: string; rollNo: string; photoUrl?: string | null; dateOfBirth?: string };
    terms: { termId: string; name: string; weight: number; percent: number | null }[];
    subjects: { subjectId: string; name: string; code: string; terms: Cell[]; percent: number | null; grade: string }[];
    percent: number;
    grade: string;
    gpa: number;
    failedSubjects?: number;
    supply?: boolean;
    pendingTerms?: number;
    position: number;
    result: string;
    remarks?: string;
  }[];
};

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

const num = (n: number | null | undefined) => (n === null || n === undefined ? "—" : String(Math.round(n * 10) / 10));

/**
 * Annual result card, one page per student: for every term the marks of each subject part by
 * part (written, viva, practical…), the term total, and the final weighted percentage.
 */
export function FinalResultCardsPrint({ year, classId, studentId, src }: { year: string; classId: string; studentId?: string; src?: string }) {
  const url = year && classId ? `/api/exams/center/final?year=${encodeURIComponent(year)}&classId=${encodeURIComponent(classId)}` : null;
  const { data, error } = usePrintData<FinalCards>(src || url);
  const cards = data ? (studentId ? data.cards.filter((c) => c.student._id === studentId) : data.cards) : [];

  // The parts each term was marked in, in first-seen order, so every card lines up the same way.
  const termParts = new Map<string, { key: string; label: string }[]>();
  for (const card of data?.cards || []) {
    for (const subject of card.subjects) {
      for (const cell of subject.terms) {
        const parts = termParts.get(cell.termId) || [];
        for (const c of cell.components) if (!parts.some((p) => p.key === c.key)) parts.push({ key: c.key, label: c.label });
        termParts.set(cell.termId, parts);
      }
    }
  }
  // A single "Total" part adds nothing next to the term total, so it is not repeated.
  const partsOf = (termId: string) => {
    const parts = termParts.get(termId) || [];
    return parts.length === 1 && ["total", "written"].includes(parts[0].key) ? [] : parts;
  };
  const columns = (data?.terms || []).reduce((n, t) => n + partsOf(t._id).length + 1, 0);
  const landscape = columns > 10;
  const complete = data?.cards.filter((c) => c.result === "PASS").length || 0;

  return (
    <PrintShell
      title="Final Result Cards"
      info={data ? `${cards.length} card(s) · ${data.classLabel} · ${data.academicYear}` : undefined}
      error={error}
      loading={!data}
      landscape={landscape}
      closable={!src}
    >
      {data
        ? cards.map((card) => {
            const failed = card.result === "FAIL";
            return (
              <section key={card.student._id} className={`doc-page rc2 fr2${card.subjects.length > 12 ? " rc2-dense" : ""}`}>
                <SchoolHead school={data.school} title="FINAL RESULT" sub={`Session ${data.academicYear}`} />
                <div className="rc2-band">
                  <b>Annual Progress Report</b>
                  <span>{[data.classLabel, data.academicYear].filter(Boolean).join(" · ")}</span>
                </div>

                <div className="rc2-profile">
                  <div className="stu-photo">
                    {card.student.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={card.student.photoUrl} alt={card.student.name} />
                    ) : (
                      <span>{card.student.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?"}</span>
                    )}
                  </div>
                  <div className="rc2-who">
                    <h2>{card.student.name}</h2>
                    <dl>
                      <div><dt>Father / Guardian</dt><dd>{card.student.fatherName || "—"}</dd></div>
                      <div><dt>Class</dt><dd>{data.classLabel}</dd></div>
                      <div><dt>Roll No.</dt><dd>{card.student.rollNo || "—"}</dd></div>
                      <div><dt>Admission No.</dt><dd>{card.student.admissionNo || "—"}</dd></div>
                      <div><dt>Session</dt><dd>{data.academicYear}</dd></div>
                      <div><dt>Date of Birth</dt><dd>{card.student.dateOfBirth ? fmtDate(card.student.dateOfBirth) : "—"}</dd></div>
                    </dl>
                  </div>
                  <div className={`rc2-badge ${card.result === "PASS" ? "pass" : failed ? "fail" : ""}`}>
                    <span>Final result</span>
                    <b>{card.result}</b>
                    {failed && card.failedSubjects ? (
                      <small>Failed in {card.failedSubjects} subject{card.failedSubjects === 1 ? "" : "s"}{card.supply ? " · eligible for supply" : ""}</small>
                    ) : card.position && card.result === "PASS" ? (
                      <small>{ordinal(card.position)} of {complete}</small>
                    ) : null}
                  </div>
                </div>

                <table className="rc2-table fr2-table">
                  <thead>
                    <tr>
                      <th rowSpan={2}>Subject</th>
                      {data.terms.map((t) => (
                        <th key={t._id} colSpan={partsOf(t._id).length + 1} className="fr2-term">
                          {t.name}
                          <small>{t.weight}% of final</small>
                        </th>
                      ))}
                      <th rowSpan={2} className="num fr2-final">Final %</th>
                      <th rowSpan={2} className="num">Grade</th>
                      <th rowSpan={2}>Status</th>
                    </tr>
                    <tr>
                      {data.terms.map((t) => (
                        <Fragment key={t._id}>
                          {partsOf(t._id).map((p) => <th key={p.key} className="num fr2-part">{p.label}</th>)}
                          <th className="num fr2-total">Total</th>
                        </Fragment>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {card.subjects.map((s) => {
                      const status = s.percent === null ? "pending" : s.percent < data.passPercent ? "fail" : "pass";
                      return (
                        <tr key={s.subjectId} className={status === "fail" ? "rc-fail" : ""}>
                          <td><b>{s.name}</b></td>
                          {data.terms.map((t) => {
                            const cell = s.terms.find((x) => x.termId === t._id);
                            return (
                              <Fragment key={t._id}>
                                {partsOf(t._id).map((p) => {
                                  const part = cell?.components.find((c) => c.key === p.key);
                                  return (
                                    <td key={p.key} className="num fr2-part">
                                      {cell?.absent ? "ABS" : part ? <>{num(part.obtained)}<small>/{part.maxMarks}</small></> : "—"}
                                    </td>
                                  );
                                })}
                                <td className="num fr2-total">
                                  {!cell || cell.obtained === null ? "—" : cell.absent ? "ABS" : <><b>{num(cell.obtained)}</b><small>/{cell.max}</small></>}
                                </td>
                              </Fragment>
                            );
                          })}
                          <td className="num fr2-final"><b>{s.percent === null ? "—" : `${num(s.percent)}%`}</b></td>
                          <td className="num"><b>{s.grade}</b></td>
                          <td><span className={`rc2-st ${status}`}>{status === "pending" ? "Pending" : status === "fail" ? "Fail" : "Pass"}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td><b>Term result</b></td>
                      {data.terms.map((t) => {
                        const total = card.terms.find((x) => x.termId === t._id);
                        return (
                          <td key={t._id} colSpan={partsOf(t._id).length + 1} className="num fr2-total">
                            <b>{total?.percent === null || total?.percent === undefined ? "Not entered" : `${num(total.percent)}%`}</b>
                          </td>
                        );
                      })}
                      <td className="num fr2-final"><b>{num(card.percent)}%</b></td>
                      <td className="num"><b>{card.grade}</b></td>
                      <td />
                    </tr>
                  </tfoot>
                </table>

                <div className="rc2-tiles">
                  {card.terms.map((t) => (
                    <div key={t.termId}><span>{t.name}</span><b>{t.percent === null ? "—" : `${num(t.percent)}%`}</b></div>
                  ))}
                  <div><span>Final</span><b>{num(card.percent)}%</b></div>
                  <div><span>Grade</span><b>{card.grade}</b></div>
                  {data.showGpa ? <div><span>GPA</span><b>{card.gpa.toFixed(2)}</b></div> : null}
                  <div><span>Position</span><b>{card.position && card.result === "PASS" ? `${ordinal(card.position)} / ${complete}` : "—"}</b></div>
                </div>

                {card.remarks ? (
                  <div className="rc2-remarks">
                    <b>Remarks</b>
                    <p>{card.remarks}</p>
                  </div>
                ) : null}
                {data.boardClass ? (
                  <p className="rc-board">Internal school examination — the final result for this class is declared by the Board.</p>
                ) : null}
                <div className="rc-scale">
                  Final % combines the terms by their weight · Grading: {gradingScaleText(data.passPercent)} · Pass mark {data.passPercent}% in every subject
                </div>
                <DocumentSigns
                  signatures={data.school.signatures}
                  signers={[
                    { label: "Class Teacher", role: "classTeacher" },
                    { label: "Controller of Exams", role: "examController" },
                    { label: "Principal", role: "principal" },
                    { label: "Parent / Guardian" },
                  ]}
                />
                <DocFoot school={data.school} />
              </section>
            );
          })
        : null}
    </PrintShell>
  );
}

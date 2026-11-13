"use client";

import { gradingScaleText } from "@/lib/gradingScale";
import { useSchoolProfile } from "@/lib/useSchoolProfile";
import { DocumentSigns, PrintShell, SchoolHead, fmtDate, usePrintData, type SchoolHeader, DocFoot } from "./PrintShell";

type TranscriptData = {
  /** Only set by previews; the live page reads the letterhead from Settings. */
  school?: SchoolHeader;
  data: {
    student: {
      name: string;
      admissionNo: string;
      rollNumber?: string;
      parentName?: string;
      dateOfBirth?: string;
      photoUrl?: string | null;
      class?: { name?: string; section?: string; academicYear?: string } | null;
    };
    cgpa: number;
    passMark?: number;
    totalCredits: number;
    terms: {
      label: string;
      gpa: number;
      credits: number;
      rows: { subject: string; code: string; credits: number; obtained: number; maxMarks: number; percent: number; grade: string; points: number }[];
    }[];
  };
};

/** Official transcript for one student: every session's marks with GPA, and the CGPA. */
export function TranscriptPrint({ studentId, src }: { studentId: string; src?: string }) {
  const { data: json, error } = usePrintData<TranscriptData>(
    src || (studentId ? `/api/reports?type=transcript&studentId=${studentId}` : null)
  );
  const profile = useSchoolProfile();
  const t = json?.data;
  const school: SchoolHeader = json?.school || profile;
  const cls = t?.student.class;
  const obtained = t?.terms.reduce((s, term) => s + term.rows.reduce((a, r) => a + r.obtained, 0), 0) || 0;
  const max = t?.terms.reduce((s, term) => s + term.rows.reduce((a, r) => a + r.maxMarks, 0), 0) || 0;
  return (
    <PrintShell
      title="Academic Transcript"
      info={t ? `${t.student.name} · CGPA ${t.cgpa.toFixed(2)}` : undefined}
      error={error || (!studentId && !src ? "Choose a student first" : "")}
      loading={!t}
      closable={!src}
    >
      {t ? (
        <section className="doc-page rc2 tr2">
          <SchoolHead school={school} title="TRANSCRIPT" sub={`Issued ${fmtDate(new Date().toISOString().slice(0, 10))}`} />
          <div className="rc2-band">
            <b>Official Academic Transcript</b>
            <span>{[cls?.name && `${cls.name}${cls.section ? ` — ${cls.section}` : ""}`, cls?.academicYear].filter(Boolean).join(" · ")}</span>
          </div>

          <div className="rc2-profile">
            <div className="stu-photo">
              {t.student.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={t.student.photoUrl} alt={t.student.name} />
              ) : (
                <span>{t.student.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?"}</span>
              )}
            </div>
            <div className="rc2-who">
              <h2>{t.student.name}</h2>
              <dl>
                <div><dt>Father / Guardian</dt><dd>{t.student.parentName || "—"}</dd></div>
                <div><dt>Class</dt><dd>{cls?.name ? `${cls.name}${cls.section ? ` — ${cls.section}` : ""}` : "—"}</dd></div>
                <div><dt>Roll No.</dt><dd>{t.student.rollNumber || "—"}</dd></div>
                <div><dt>Admission No.</dt><dd>{t.student.admissionNo}</dd></div>
                <div><dt>Session</dt><dd>{cls?.academicYear || "—"}</dd></div>
                <div><dt>Date of Birth</dt><dd>{t.student.dateOfBirth ? fmtDate(t.student.dateOfBirth) : "—"}</dd></div>
              </dl>
            </div>
            <div className="rc2-badge pass">
              <span>CGPA</span>
              <b>{t.cgpa.toFixed(2)}</b>
              <small>{t.totalCredits} credits</small>
            </div>
          </div>

          {!t.terms.length ? <p className="tr2-empty">No marks have been recorded for this student yet.</p> : null}

          {t.terms.map((term) => (
            <div className="tr2-term" key={term.label}>
              <div className="tr2-term-head">
                <b>Session {term.label}</b>
                <span>{term.credits} credits · GPA <strong>{term.gpa.toFixed(2)}</strong></span>
              </div>
              <table className="rc2-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Subject</th>
                    <th className="num">Credits</th>
                    <th className="num">Max</th>
                    <th className="num">Obtained</th>
                    <th className="num">%</th>
                    <th className="num">Grade</th>
                    <th className="num">Grade points</th>
                  </tr>
                </thead>
                <tbody>
                  {term.rows.map((r, i) => (
                    <tr key={`${r.code}-${i}`} className={r.grade === "F" ? "rc-fail" : ""}>
                      <td>{r.code}</td>
                      <td><b>{r.subject}</b></td>
                      <td className="num">{r.credits}</td>
                      <td className="num">{r.maxMarks}</td>
                      <td className="num"><b>{r.obtained}</b></td>
                      <td className="num">{r.percent}%</td>
                      <td className="num"><b>{r.grade}</b></td>
                      <td className="num">{r.points.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

          <div className="rc2-tiles">
            <div><span>CGPA</span><b>{t.cgpa.toFixed(2)}</b></div>
            <div><span>Total credits</span><b>{t.totalCredits}</b></div>
            <div><span>Sessions</span><b>{t.terms.length}</b></div>
            <div><span>Marks</span><b>{obtained} / {max}</b></div>
            <div><span>Overall</span><b>{max ? `${Math.round((obtained / max) * 1000) / 10}%` : "—"}</b></div>
          </div>
          <div className="rc-scale">Grading: {gradingScaleText(t.passMark ?? 40)}</div>
          <p className="tr2-note">This transcript is issued from the school&apos;s examination record. It is not valid without the signature and stamp of the institution.</p>
          <DocumentSigns
            signatures={school.signatures}
            signers={[
              { label: "Prepared by" },
              { label: "Controller of Exams", role: "examController" },
              { label: "Principal", role: "principal" },
            ]}
          />
          <DocFoot school={school} />
        </section>
      ) : null}
    </PrintShell>
  );
}

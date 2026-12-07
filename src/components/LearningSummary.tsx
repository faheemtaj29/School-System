"use client";

import Link from "next/link";

export type SubjectProgress = {
  id: string;
  name: string;
  lessons: { completed?: boolean }[];
  materials: { completed?: boolean }[];
};

const ACCENTS = ["jade", "saffron", "indigo", "red"] as const;

function percent(done: number, total: number) {
  return total ? Math.round((done / total) * 100) : 0;
}

/** Colourful progress overview shown above the class subjects. Built only from data the portal already loads. */
export function LearningSummary({ subjects, student, assignmentsDue }: { subjects: SubjectProgress[]; student: boolean; assignmentsDue: number }) {
  const rows = subjects.map((subject, index) => {
    const items = [...subject.lessons, ...subject.materials];
    const done = items.filter((item) => item.completed).length;
    return { id: subject.id, name: subject.name, done, total: items.length, pct: percent(done, items.length), accent: ACCENTS[index % ACCENTS.length] };
  });
  const done = rows.reduce((sum, row) => sum + row.done, 0);
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const overall = percent(done, total);
  return <section className="learn-summary" aria-label="Learning progress">
    <div className="learn-summary-top">
      <div className="learn-ring" style={{ ["--pct" as string]: overall }} role="img" aria-label={`${overall}% of lessons and materials completed`}>
        <b>{overall}%</b>
      </div>
      <div className="learn-summary-text">
        <h3>{total ? `${done} of ${total} lessons and materials done` : "Your learning starts here"}</h3>
        <p>{total ? "Keep going, one lesson at a time." : "Lessons will appear here when your teacher publishes them."}</p>
        <div className="learn-links">
          <Link href={student ? "/homework?due=1" : "/homework"} className="learn-link indigo">Homework &amp; Diary{assignmentsDue ? ` · ${assignmentsDue} due` : ""}</Link>
          <Link href="/portal?tab=results" className="learn-link saffron">My Results</Link>
        </div>
      </div>
    </div>
    {rows.length ? <div className="learn-subjects">
      {rows.map((row) => <a key={row.id} href={`#learn-subject-${row.id}`} className={`learn-subject ${row.accent}`}>
        <strong>{row.name}</strong>
        <span className="learn-bar" aria-hidden="true"><i style={{ width: `${row.pct}%` }} /></span>
        <small>{row.total ? `${row.done}/${row.total} done` : "Nothing published yet"}</small>
      </a>)}
    </div> : null}
  </section>;
}

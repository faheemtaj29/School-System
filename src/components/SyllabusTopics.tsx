"use client";

import { useEffect, useState } from "react";

type Row = { title: string; topics: string[] };

function academicYearNow() {
  const d = new Date();
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-${String(y + 1).slice(2)}`;
}

/** The topics of the syllabus for one class and subject, so planning screens can pick from it instead of retyping. */
export function SyllabusTopics({ classId, subjectId, onPick, current }: { classId: string; subjectId: string; onPick: (topic: string) => void; current: string }) {
  const [units, setUnits] = useState<Row[]>([]);
  useEffect(() => {
    if (!classId || !subjectId) { setUnits([]); return; }
    let live = true;
    fetch(`/api/academics?kind=syllabi&classId=${classId}&subjectId=${subjectId}&year=${encodeURIComponent(academicYearNow())}`)
      .then((r) => r.json())
      .then((d) => { if (live) setUnits((d.syllabi?.[0]?.units || []).map((u: { title: string; topics?: string[] }) => ({ title: u.title, topics: u.topics || [] }))); })
      .catch(() => { if (live) setUnits([]); });
    return () => { live = false; };
  }, [classId, subjectId]);
  if (!classId || !subjectId) return <p className="muted" style={{ marginTop: 8 }}>Choose a class and subject to pick a topic from its syllabus.</p>;
  if (!units.length) return <p className="muted" style={{ marginTop: 8 }}>No syllabus for this class and subject yet. Add it in the Syllabus tab, then topics appear here.</p>;
  return (
    <div className="syllabus-topic-picker">
      <b>From the syllabus</b>
      {units.map((unit) => (
        <div key={unit.title} className="syllabus-topic-row">
          <span>{unit.title}</span>
          {unit.topics.map((topic) => (
            <button key={topic} type="button" className={`curriculum-chip${current === topic ? " active" : ""}`} onClick={() => onPick(topic)}>{topic}</button>
          ))}
        </div>
      ))}
    </div>
  );
}


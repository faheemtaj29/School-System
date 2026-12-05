"use client";

import { useEffect, useMemo, useState } from "react";
import { VISUAL_LESSON_PACKS, getVisualLessonPack } from "@/backend/data/visualLessonPacks";

type Subject = { _id: string; name: string };
type SchoolClass = { _id: string; name: string; section: string; subjects: Subject[] };

export default function StarterContent() {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [packKey, setPackKey] = useState(VISUAL_LESSON_PACKS[0].key);
  const [publish, setPublish] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const selectedClass = useMemo(() => classes.find((item) => item._id === classId), [classes, classId]);
  const selectedSubject = selectedClass?.subjects.find((item) => item._id === subjectId);
  const pack = getVisualLessonPack(packKey)!;

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/classes", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load classes.");
        return response.json();
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        const available = (data.classes || []) as SchoolClass[];
        setClasses(available);
        setClassId(available[0]?._id || "");
        setSubjectId(available[0]?.subjects[0]?._id || "");
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load classes.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function install() {
    if (!classId || !subjectId || !pack) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch("/api/learning/starter-pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId, subjectId, pack: pack.key, publish }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not install the pack.");
      const updated = data.updated ? ` ${data.updated} unchanged pack lesson(s) refreshed.` : "";
      const preserved = data.preserved ? ` ${data.preserved} edited lesson(s) kept as they are.` : "";
      setNotice(`${data.created} new lesson(s) added.${updated}${preserved} ${data.skipped} lesson(s) skipped.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not install the pack.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack-lg">
      <section className="career-admin-hero">
        <div>
          <span>CURRICULUM CONTENT STUDIO</span>
          <h1>Starter Content Packs</h1>
          <p>Preview original lessons, install them for a class, then review or edit them in Interactive Lessons.</p>
        </div>
      </section>

      <section className="panel site-form">
        {loading ? <p role="status">Loading class list…</p> : null}
        {error ? <p role="alert" className="alert err">{error}</p> : null}
        <div className="site-form-grid">
          <label>Class
            <select value={classId} onChange={(event) => {
              const nextClass = classes.find((item) => item._id === event.target.value);
              setClassId(event.target.value);
              setSubjectId(nextClass?.subjects[0]?._id || "");
            }} disabled={loading || !classes.length}>
              {classes.map((item) => <option key={item._id} value={item._id}>{item.name} {item.section}</option>)}
            </select>
          </label>
          <label>Subject
            <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)} disabled={!selectedClass?.subjects.length}>
              {selectedClass?.subjects.map((subject) => <option key={subject._id} value={subject._id}>{subject.name}</option>)}
            </select>
          </label>
          <label>Starter pack
            <select value={packKey} onChange={(event) => setPackKey(event.target.value)}>
              {VISUAL_LESSON_PACKS.map((item) => <option key={item.key} value={item.key}>{item.title}</option>)}
            </select>
          </label>
        </div>

        {pack ? (
          <div className="career-job-card" style={{ marginTop: 16 }}>
            <div>
              <span className="career-status published">{pack.level} · {pack.language}</span>
              <h2>{pack.title}</h2>
              <p>{pack.coverage}</p>
              <p>{pack.lessons.length} lessons · Recommended subject: {pack.recommendedSubject}{selectedSubject ? ` · Selected: ${selectedSubject.name}` : ""}</p>
              <details>
                <summary>Preview lesson list</summary>
                <ul>{pack.lessons.map((lesson) => <li key={lesson.key}>{lesson.topic} — {lesson.prompt}</li>)}</ul>
              </details>
            </div>
          </div>
        ) : null}

        <label className="site-form-wide" style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 16 }}>
          <input type="checkbox" checked={publish} onChange={(event) => setPublish(event.target.checked)} />
          Publish immediately. Leave unchecked to install as drafts for teacher review.
        </label>
        <div className="career-form-actions">
          <button type="button" className="btn-primary" disabled={busy || loading || !classId || !subjectId} onClick={() => void install()}>
            {busy ? "Installing…" : "Install selected pack"}
          </button>
          {notice ? <p role="status">{notice}</p> : null}
          {!loading && !classes.length ? <p>No classes are set up yet. Add a class and assign a subject first.</p> : null}
        </div>
      </section>
    </div>
  );
}

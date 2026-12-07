"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EmptyState, Field, Panel, inputClass } from "@/components/ui";

export type SyllabusUnit = { no: number; title: string; idea?: string; topics: string[]; draftId: string | null };
type LessonStatus = { _id: string; unit?: string; topic: string; status: "draft" | "published" };
type Language = "english" | "urdu" | "bilingual";

export function SyllabusPacks<Lesson extends LessonStatus>({ classId, subjectId, units, lessons, loading, error, onOpen }: {
  classId: string;
  subjectId: string;
  units: SyllabusUnit[];
  lessons: Lesson[];
  loading: boolean;
  error?: string;
  onOpen: (lesson: Lesson) => void;
}) {
  const [selected, setSelected] = useState<number>();
  const [language, setLanguage] = useState<Language>("bilingual");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  if (!classId || !subjectId) return <EmptyState message="Choose a class and subject to see its chapter packs." />;
  if (loading) return <p role="status">Loading class syllabus…</p>;
  if (error) return <p className="alert err" role="alert">{error}</p>;
  if (!units.length) return (
    <Panel title="Class chapter packs">
      <EmptyState message="This class and subject have no saved syllabus chapters." />
      <Link className="btn-ghost" href="/academics">Open Academics to set up the syllabus</Link>
    </Panel>
  );

  const matchingLesson = (unit: SyllabusUnit) => lessons.find(lesson =>
    lesson._id === unit.draftId || (lesson.unit === unit.title && lesson.topic === unit.title)
  );
  const chapter = units.find(unit => unit.no === selected) || units[0];
  const lesson = matchingLesson(chapter);
  const canCreateDraft = Boolean(chapter.draftId);
  const published = units.filter(unit => matchingLesson(unit)?.status === "published").length;
  const drafts = units.filter(unit => matchingLesson(unit)?.status === "draft").length;

  async function openChapter() {
    if (lesson) { onOpen(lesson); return; }
    if (!canCreateDraft) return;
    const controller = new AbortController();
    pending.current?.abort();
    pending.current = controller;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/learning/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId, subjectId, unitNo: chapter.no, draftId: chapter.draftId, language }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not open the chapter draft.");
      if (!controller.signal.aborted) onOpen(data.lesson);
    } catch (cause) {
      if (!controller.signal.aborted) setMessage(cause instanceof Error ? cause.message : "Could not open the chapter draft.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <Panel title="Class chapter packs" meta={published + " / " + units.length + " PUBLISHED"}>
      <p>{drafts} chapter(s) in draft. Choose a saved syllabus chapter and review it before publishing.</p>
      <div className="form-grid">
        <Field label="Syllabus chapter">
          <select className={inputClass} value={chapter.no} disabled={busy}
            onChange={event => { setSelected(Number(event.target.value)); setMessage(""); }}>
            {units.map(unit => (
              <option key={unit.no} value={unit.no}>
                {unit.no}. {unit.title} · {matchingLesson(unit)?.status || "Not started"}
              </option>
            ))}
          </select>
        </Field>
        {!lesson && canCreateDraft ? (
          <Field label="Lesson language">
            <select className={inputClass} value={language} disabled={busy} onChange={event => setLanguage(event.target.value as Language)}>
              <option value="bilingual">English + Urdu</option><option value="english">English</option><option value="urdu">Urdu</option>
            </select>
          </Field>
        ) : null}
      </div>
      <div className="learning-pack-summary">
        <h3>{chapter.title}</h3>
        {chapter.idea ? <p>{chapter.idea}</p> : <p>Add an explanation during lesson review.</p>}
        {chapter.topics.length ? <ul>{[...new Set(chapter.topics)].map(topic => <li key={topic}>{topic}</li>)}</ul> : null}
        {!lesson && canCreateDraft ? <p>The draft can include multiple-choice questions already saved for this chapter in the class question bank.</p> : null}
      </div>
      {message ? <p className="alert err" role="alert">{message}</p> : null}
      {lesson || canCreateDraft ? (
        <button type="button" className="btn-primary" disabled={busy} aria-busy={busy} onClick={() => void openChapter()}>
          {busy ? "Opening…" : lesson ? "Open chapter lesson" : "Create chapter draft"}
        </button>
      ) : (
        <Link className="btn-ghost" href="/academics">Set up the current school year&apos;s syllabus</Link>
      )}
    </Panel>
  );
}

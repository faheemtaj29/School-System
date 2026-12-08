"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Journey } from "@/lib/learningJourney";

type Loaded = { homework?: { assigned: number; submitted: number }; student: { id: string; name: string; admissionNo?: string; className: string; external: boolean }; journey: Journey };
const SUBJECT_COLORS = ["#4c5fd5", "#d6483d", "#157a5c", "#e8992e", "#0b8aa3", "#7a4cd5"];
const WEEK_COLORS = ["#4c5fd5", "#d6483d", "#e8992e", "#157a5c", "#0b8aa3", "#7a4cd5", "#d6338a"];
const KIND_TONE: Record<string, { bg: string; ink: string }> = {
  Lesson: { bg: "#e3f2ec", ink: "#0e5c44" }, Quiz: { bg: "#eceefc", ink: "#3a46a8" }, Typing: { bg: "#e3f4f7", ink: "#0b6376" },
  "Book reading": { bg: "#fef0e0", ink: "#9a3d06" }, Tracing: { bg: "#f0eafc", ink: "#5b34b0" }, Game: { bg: "#fde7f3", ink: "#a3105f" },
};

/** One learner's journey. Reads existing learning records; it never edits them. */
export function LearningJourney({ studentId, links = [], extraTiles = [] }: { studentId: string; links?: { label: string; href: string }[]; extraTiles?: { label: string; value: string }[] }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!studentId) return;
    const controller = new AbortController();
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setData(null);
    setError("");
    fetch(`/api/learning/journey?studentId=${encodeURIComponent(studentId)}&tz=${encodeURIComponent(zone)}`, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Could not load this learner's journey.");
        setData(body);
      })
      .catch((cause) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load this learner's journey."); });
    return () => controller.abort();
  }, [studentId]);

  if (error) return <div className="alert err" role="alert">{error}</div>;
  if (!data) return <p role="status">Loading learner journey…</p>;
  const { student, journey } = data;
  const { totals } = journey;
  const peak = Math.max(1, ...journey.week.map((day) => day.count));
  const tiles = [
    { label: "Lessons completed", value: `${totals.lessonsDone} of ${totals.lessonsTotal}`, bg: "#e3f2ec", ink: "#0e5c44", edge: "#157a5c" },
    { label: "Books read", value: String(totals.booksRead), bg: "#fef0e0", ink: "#9a3d06", edge: "#ea7a1c" },
    { label: "Best typing speed", value: totals.bestWpm ? `${totals.bestWpm} wpm` : "No typing yet", bg: "#e3f4f7", ink: "#0b6376", edge: "#0b8aa3" },
    { label: "Games played", value: String(totals.gamesPlayed), bg: "#fde7f3", ink: "#a3105f", edge: "#d6338a" },
    ...(data.homework?.assigned ? [{ label: "Homework handed in (90 days)", value: `${data.homework.submitted} of ${data.homework.assigned}`, bg: "#eceefc", ink: "#3a46a8", edge: "#4c5fd5" }] : []),
    ...extraTiles.map((tile) => ({ ...tile, bg: "#f2f4f7", ink: "#33415c", edge: "#64748b" })),
  ];

  return (
    <div className="journey">
      <div className="journey-head">
        <span className="journey-avatar" aria-hidden="true">{student.name.slice(0, 1).toUpperCase()}</span>
        <div className="journey-who">
          <h3>{student.name}</h3>
          <p>{[student.admissionNo, student.className || (student.external ? "External learner" : "No class yet")].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="journey-links">
          {links.map((link) => <Link key={link.href} className="learn-link" href={link.href}>{link.label}</Link>)}
        </div>
      </div>

      <div className="journey-tiles">
        {tiles.map((tile) => (
          <div key={tile.label} className="journey-tile" style={{ background: tile.bg, borderTopColor: tile.edge }}>
            <span style={{ color: tile.ink }}>{tile.label}</span>
            <b style={{ color: tile.ink }}>{tile.value}</b>
          </div>
        ))}
      </div>

      <div className="journey-grid">
        <section className="journey-card" aria-label="Recent activity">
          <h4>Recent activity</h4>
          {journey.recent.length ? (
            <div className="table-scroll">
              <table className="reg">
                <thead><tr><th>Lesson or activity</th><th>Type</th><th>Result</th><th>Date</th></tr></thead>
                <tbody>
                  {journey.recent.map((event) => {
                    const tone = KIND_TONE[event.kind];
                    return (
                      <tr key={event.id}>
                        <td>{event.title}</td>
                        <td><span className="journey-kind" style={{ background: tone.bg, color: tone.ink }}>{event.kind}</span></td>
                        <td><b>{event.result}</b></td>
                        <td>{new Date(event.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <p className="journey-empty">No learning activity yet. It shows up here as soon as lessons, typing, reading or games are used.</p>}
          <p className="journey-note">Marks and results stay in Exams and Results. This view only reads learning records.</p>
        </section>

        <div className="journey-side">
          <section className="journey-card" aria-label="Progress by subject">
            <h4>Progress by subject</h4>
            {journey.subjects.length ? journey.subjects.map((subject, index) => (
              <div key={subject.id} className="journey-bar">
                <div><span>{subject.name}</span><b>{subject.done} of {subject.total} · {subject.percent}%</b></div>
                <div className="journey-track"><i style={{ width: `${subject.percent}%`, background: SUBJECT_COLORS[index % SUBJECT_COLORS.length] }} /></div>
              </div>
            )) : <p className="journey-empty">No subjects are assigned to this class yet.</p>}
          </section>

          <section className="journey-card" aria-label="Learning this week">
            <h4>Learning this week</h4>
            <div className="journey-week">
              {journey.week.map((day, index) => (
                <div key={day.date} title={`${day.count} activities`}>
                  <i style={{ height: `${Math.max(4, Math.round((day.count / peak) * 90))}px`, background: WEEK_COLORS[index % WEEK_COLORS.length] }} />
                  <span>{day.label}</span>
                  <small>{day.count}</small>
                </div>
              ))}
            </div>
          </section>

          <section className="journey-card" aria-label="Badges">
            <h4>Badges</h4>
            <div className="journey-badges">
              {journey.badges.map((badge) => (
                <div key={badge.key} title={badge.hint} className={badge.earned ? "earned" : "locked"}>
                  <b style={badge.earned ? { background: badge.color } : undefined}>{badge.label.slice(0, 1)}</b>
                  <span>{badge.label}</span>
                  <small>{badge.earned ? "Earned" : badge.hint}</small>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

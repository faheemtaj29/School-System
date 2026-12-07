"use client";

import { useEffect, useState } from "react";
import type { TimetableView, ConflictWarning, LegacyTimetableAudit } from "@/backend/services/timetable.service";
import type { Weekday } from "@/backend/models/Timetable";

type ClassRow = { _id: string; name: string; section: string; hasTimetable: boolean };
type Meta = { subjects: { _id: string; name: string; code: string }[]; teachers: { _id: string; name: string }[] };
type YearList = { academicYears: string[]; defaultAcademicYear: string };

const DAYS: Weekday[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function TimetablePage() {
  const [academicYear, setAcademicYear] = useState("");
  const [academicYears, setAcademicYears] = useState<string[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [classesLoading, setClassesLoading] = useState(false);
  const [classesError, setClassesError] = useState("");
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [tt, setTt] = useState<TimetableView | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(false);
  const [conflicts, setConflicts] = useState<ConflictWarning[]>([]);
  const [editSlot, setEditSlot] = useState<{ day: Weekday; period: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [audit, setAudit] = useState<LegacyTimetableAudit | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState("");

  // Slot editor state
  const [slotSubject, setSlotSubject] = useState("");
  const [slotTeacher, setSlotTeacher] = useState("");
  const [slotRoom, setSlotRoom] = useState("");
  const [slotLabel, setSlotLabel] = useState("");
  const [slotIsBreak, setSlotIsBreak] = useState(false);
  const [slotStart, setSlotStart] = useState("");
  const [slotEnd, setSlotEnd] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/timetable?action=years", { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error("Academic years could not be loaded.");
        return r.json() as Promise<YearList>;
      })
      .then((data) => {
        setAcademicYears(data.academicYears || []);
        setAcademicYear((current) => current && data.academicYears?.includes(current) ? current : data.defaultAcademicYear || "");
      })
      .catch(() => { if (!controller.signal.aborted) setClassesError("Academic years could not be loaded. Please refresh and try again."); });
    fetch("/api/timetable?action=meta", { signal: controller.signal })
      .then((r) => r.ok ? r.json() : Promise.reject())
      .then(setMeta)
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setSelectedClass("");
    setTt(null);
    if (!academicYear) { setClasses([]); setClassesLoading(false); return; }
    const controller = new AbortController();
    setClassesLoading(true);
    setClassesError("");
    fetch(`/api/timetable?action=classes&academicYear=${encodeURIComponent(academicYear)}`, { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error("Classes could not be loaded.");
        return r.json() as Promise<ClassRow[]>;
      })
      .then((rows) => setClasses(Array.isArray(rows) ? rows : []))
      .catch(() => { if (!controller.signal.aborted) { setClasses([]); setClassesError("Classes could not be loaded. Please try again."); } })
      .finally(() => { if (!controller.signal.aborted) setClassesLoading(false); });
    return () => controller.abort();
  }, [academicYear]);

  useEffect(() => {
    if (!selectedClass) { setTt(null); return; }
    setLoading(true);
    fetch(`/api/timetable/${selectedClass}?academicYear=${academicYear}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setTt)
      .catch(() => setTt(null))
      .finally(() => setLoading(false));
  }, [selectedClass, academicYear]);

  async function initTimetable() {
    const res = await fetch("/api/timetable", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ classId: selectedClass, academicYear }),
    });
    if (res.ok) setTt(await res.json());
  }

  function openSlot(day: Weekday, period: number) {
    const existing = tt?.slots.find((s) => s.day === day && s.period === period);
    setSlotSubject(existing?.subjectId || "");
    setSlotTeacher(existing?.teacherId || "");
    setSlotRoom(existing?.room || "");
    setSlotLabel(existing?.label || "");
    setSlotIsBreak(existing?.isBreak || false);
    setSlotStart(existing?.startTime || "");
    setSlotEnd(existing?.endTime || "");
    setEditSlot({ day, period });
  }

  async function saveSlot() {
    if (!tt || !editSlot) return;
    setSaving(true);
    const slot = {
      day: editSlot.day,
      period: editSlot.period,
      subject: slotSubject || undefined,
      teacher: slotTeacher || undefined,
      room: slotRoom || undefined,
      label: slotLabel || undefined,
      isBreak: slotIsBreak,
      startTime: slotStart || undefined,
      endTime: slotEnd || undefined,
    };
    const res = await fetch(`/api/timetable/${selectedClass}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "setSlot", academicYear, slot }),
    });
    if (res.ok) {
      const data = await res.json();
      setTt(data.timetable);
      setConflicts(data.conflicts || []);
    }
    setSaving(false);
    setEditSlot(null);
  }

  async function clearSlot(day: Weekday, period: number) {
    if (!tt) return;
    await fetch(`/api/timetable/${selectedClass}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "clearSlot", academicYear, day, period }),
    });
    setTt((prev) => prev ? { ...prev, slots: prev.slots.filter((s) => !(s.day === day && s.period === period)) } : prev);
  }

  async function publish() {
    setPublishing(true);
    await fetch(`/api/timetable/${selectedClass}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "publish", academicYear }),
    });
    setTt((prev) => prev ? { ...prev, publishedAt: new Date().toISOString() } : prev);
    setPublishing(false);
  }

  async function auditLegacy() {
    setAuditLoading(true);
    setAuditError("");
    try {
      const response = await fetch("/api/timetable?action=legacyAudit", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The old timetable audit could not be loaded.");
      setAudit(data as LegacyTimetableAudit);
    } catch (error) {
      setAuditError(error instanceof Error ? error.message : "The old timetable audit could not be loaded.");
    } finally {
      setAuditLoading(false);
    }
  }

  const activeDays = tt ? tt.days : ["Mon", "Tue", "Wed", "Thu", "Fri"] as Weekday[];
  const periods = tt ? Array.from({ length: tt.periodsPerDay }, (_, i) => i + 1) : [];

  return (
    <div className="page-wrap">
      <div className="page-head">
        <h1 className="page-title">Timetable</h1>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <a href="/campus" className="btn-ghost">Campus Operations</a>
          <button type="button" onClick={auditLegacy} disabled={auditLoading} className="btn-dark">
            {auditLoading ? "Checking…" : "Audit old schedule"}
          </button>
          <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="tt-toolbar-select" style={{ width: "auto" }} disabled={!academicYears.length}>
            {!academicYears.length && <option value="">No academic years</option>}
            {academicYears.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
          <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)} className="tt-toolbar-select" style={{ minWidth: 180 }} disabled={!academicYear || classesLoading || !classes.length}>
            <option value="">Select Class</option>
            {classes.map((c) => (
              <option key={c._id} value={c._id}>{c.name} {c.section}{c.hasTimetable ? " ✓" : ""}</option>
            ))}
          </select>
          {tt && !tt.publishedAt && (
            <button onClick={publish} disabled={publishing} className="btn btn-sm btn-primary">
              {publishing ? "Publishing…" : "Publish"}
            </button>
          )}
          {tt?.publishedAt && <span className="badge badge-success">Published</span>}
        </div>
      </div>

      {conflicts.length > 0 && (
        <div className="tt-conflicts">
          <b>Teacher conflicts:</b>
          {conflicts.map((c, i) => (
            <span key={i} className="tt-conflict-pill">{c.teacherName} — {c.day} P{c.period} also in {c.conflictClass}</span>
          ))}
        </div>
      )}

      {auditError && <p role="alert" className="alert err" style={{ marginTop: 16 }}>{auditError}</p>}
      {audit && (
        <section aria-label="Read-only legacy timetable audit" style={{ margin: "16px 0", padding: 16, border: "1px solid var(--border, #d7e1dc)", borderRadius: 12, background: "var(--surface, #fff)" }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Old timetable data audit (read-only)</h2>
          <p className="mk-muted" style={{ margin: "0 0 12px" }}>
            {audit.scanned === 0
              ? "No old Campus Ops timetable records were found. This report does not change either schedule."
              : `${audit.scanned} old records checked. No records were changed or deleted.`}
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            <span className="badge">Ready to import: {audit.readyToImport}</span>
            <span className="badge badge-success">Already present: {audit.alreadyPresent}</span>
            <span className="badge">Exact duplicates: {audit.exactDuplicates}</span>
            <span className="badge badge-danger">Conflicts: {audit.conflicts}</span>
            <span className="badge">Unresolved: {audit.unresolved}</span>
            <span className="badge">Duplicate planner slots: {audit.canonicalDuplicateSlots}</span>
          </div>
          {audit.examples.length > 0 && (
            <div className="table-scroll">
              <table className="reg">
                <thead><tr><th>Class</th><th>Year</th><th>Day</th><th>Period</th><th>Finding</th></tr></thead>
                <tbody>{audit.examples.map((item, index) => (
                  <tr key={`${item.className}-${item.day}-${item.period}-${index}`}>
                    <td>{item.className}</td><td>{item.academicYear || "—"}</td><td>{item.day || "—"}</td><td>{item.period ?? "—"}</td><td>{item.issue}</td>
                  </tr>
                ))}</tbody>
              </table>
              {audit.scanned > audit.examples.length && <p className="mk-muted">Showing the first {audit.examples.length} findings.</p>}
            </div>
          )}
        </section>
      )}

      {classesError && <p role="alert" className="mk-muted" style={{ marginTop: 24 }}>{classesError}</p>}
      {!classesError && !academicYears.length && <p className="mk-muted" style={{ marginTop: 24 }}>Classes are not set up for an academic year yet. Add classes under Classes first.</p>}
      {!classesError && academicYear && !classesLoading && !classes.length && <p className="mk-muted" style={{ marginTop: 24 }}>No classes found for {academicYear}. Add a class for this academic year under Classes.</p>}
      {classesLoading && <p className="mk-muted" style={{ marginTop: 24 }}>Loading classes…</p>}
      {!selectedClass && classes.length > 0 && <p className="mk-muted" style={{ marginTop: 24 }}>Select a class to view or edit its timetable.</p>}

      {selectedClass && loading && <p className="mk-muted" style={{ marginTop: 24 }}>Loading…</p>}

      {selectedClass && !loading && !tt && (
        <div style={{ marginTop: 32, textAlign: "center" }}>
          <p>No timetable yet for this class.</p>
          <button onClick={initTimetable} className="btn btn-primary" style={{ marginTop: 8 }}>Create Timetable</button>
        </div>
      )}

      {tt && !loading && (
        <div className="tt-scroll">
          <table className="tt-grid">
            <thead>
              <tr>
                <th className="tt-th tt-period-head">Period</th>
                {activeDays.map((d) => <th key={d} className="tt-th">{d}</th>)}
              </tr>
            </thead>
            <tbody>
              {periods.map((p) => (
                <tr key={p}>
                  <td className="tt-td tt-period-num">{p}</td>
                  {activeDays.map((d) => {
                    const slot = tt.slots.find((s) => s.day === d && s.period === p);
                    return (
                      <td key={d} className={`tt-td tt-cell${slot?.isBreak ? " tt-break" : ""}`} onClick={() => openSlot(d, p)}>
                        {slot ? (
                          slot.isBreak ? (
                            <span className="tt-break-label">{slot.label || "Break"}</span>
                          ) : (
                            <div className="tt-slot">
                              <span className="tt-subj">{slot.subjectName || slot.label || "—"}</span>
                              {slot.teacherName && <span className="tt-teacher">{slot.teacherName}</span>}
                              {slot.room && <span className="tt-room">{slot.room}</span>}
                            </div>
                          )
                        ) : <span className="tt-empty">+</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editSlot && (
        <div className="modal-backdrop" onClick={() => setEditSlot(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <b>Slot: {editSlot.day} — Period {editSlot.period}</b>
              <button type="button" className="modal-close" onClick={() => setEditSlot(null)}>✕</button>
            </div>
            <div className="modal-body">
              <label className="form-label">
                <input type="checkbox" checked={slotIsBreak} onChange={(e) => setSlotIsBreak(e.target.checked)} /> Break / non-teaching slot
              </label>
              {!slotIsBreak && (
                <>
                  <label className="form-label">Subject
                    <select className="tt-toolbar-select" value={slotSubject} onChange={(e) => setSlotSubject(e.target.value)}>
                      <option value="">— none —</option>
                      {meta?.subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                    </select>
                  </label>
                  <label className="form-label">Teacher
                    <select className="tt-toolbar-select" value={slotTeacher} onChange={(e) => setSlotTeacher(e.target.value)}>
                      <option value="">— none —</option>
                      {meta?.teachers.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
                    </select>
                  </label>
                  <label className="form-label">Room
                    <input className="form-input" value={slotRoom} onChange={(e) => setSlotRoom(e.target.value)} placeholder="e.g. R-12" />
                  </label>
                </>
              )}
              {slotIsBreak && (
                <label className="form-label">Label
                  <input className="form-input" value={slotLabel} onChange={(e) => setSlotLabel(e.target.value)} placeholder="Break, Assembly…" />
                </label>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <label className="form-label" style={{ flex: 1 }}>Start
                  <input type="time" className="form-input" value={slotStart} onChange={(e) => setSlotStart(e.target.value)} />
                </label>
                <label className="form-label" style={{ flex: 1 }}>End
                  <input type="time" className="form-input" value={slotEnd} onChange={(e) => setSlotEnd(e.target.value)} />
                </label>
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-danger-outline btn-sm" onClick={() => { clearSlot(editSlot.day, editSlot.period); setEditSlot(null); }}>Clear Slot</button>
              <button className="btn btn-primary" onClick={saveSlot} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

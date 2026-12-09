"use client";

import { SyllabusTopics } from "@/components/SyllabusTopics";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { EmptyState, Field, Hero, Panel, inputClass } from "@/components/ui";
import { ACTIVITY_LABELS, STAGE_BY_KEY, activitiesInLesson } from "@/lib/levelStages";

type Sub = { _id: string; name: string; code?: string };
type Cls = { _id: string; name: string; section: string; subjects?: Sub[] };
type Unit = { no: number; title: string; idea?: string; topics: string[]; term: "first" | "second"; weekFrom: number; weekTo: number; status: "pending" | "teaching" | "done"; objectives?: string[]; periods?: number; periodMinutes?: number; plannedOn?: string };
type Syl = { _id?: string; classId: string; subjectId: string; academicYear: string; title: string; totalWeeks: number; units: Unit[]; notes?: string; board?: string; textbook?: string; published?: boolean; note?: string };
type PaperQ = { text: string; options?: string[]; answer?: string; marks: number; source: string };
type Paper = { school: string; className: string; subject: string; term: string; minutes: number; totalMarks: number; seed: number; fromBank: number; generated: number; sections: { title: string; instructions: string; questions: PaperQ[] }[] };
type Plan = { topic: string; className: string; subject: string; minutes: number; unit: string; objectives: string[]; materials: string[]; steps: { min: number; title: string; detail: string }[]; assessment: string[]; answers: string[]; homework: string; differentiation: string };
type Q = { _id: string; type: string; text: string; options?: string[]; answer?: string; marks: number; unit?: string; subjectId?: { name: string }; classId?: { name: string; section: string } };
type Cov = { id: string; className: string; subject: string; done: number; total: number; due: number; behind: number; current: string };
type Tutor = { top?: { unit: { title: string; idea: string; topics: string[] }; family: string; band: string }; also: { unit: { title: string }; family: string; band: string }[]; practice: { q: string; a: string }[]; lectures: { _id: string; title: string; recordingUrl?: string; meetingUrl?: string }[]; materials: { _id: string; title: string; url: string }[]; bank: { _id: string; text: string; answer?: string }[] };

const TABS = [
  ["syllabus", "Syllabus"],
  ["lesson", "Lesson plan"],
  ["paper", "Paper maker"],
  ["datesheet", "Date sheet"],
  ["bank", "Question bank"],
  ["tutor", "Ask the teacher"],
] as const;
type Tab = (typeof TABS)[number][0];

const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function printHtml(title: string, body: string) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:28px;font-size:13px;line-height:1.5}
    h1{font-size:18px;text-align:center;margin:0}h2{font-size:14px;margin:18px 0 6px;border-bottom:1px solid #999;padding-bottom:3px}
    .meta{display:flex;justify-content:space-between;border:1px solid #999;padding:6px 10px;margin:10px 0}
    ol{padding-left:22px}li{margin:6px 0}.opts{display:flex;gap:18px;flex-wrap:wrap;margin-top:3px}
    table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:5px 7px;text-align:left;vertical-align:top}
    .small{font-size:11px;color:#555}@media print{button{display:none}}
  </style></head><body>${body}<script>setTimeout(()=>print(),300)</script></body></html>`);
  w.document.close();
}

async function api<T>(body: unknown): Promise<T> {
  const res = await fetch("/api/academics", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed");
  return data as T;
}

/**
 * Academics: syllabus drafting and progress, lesson plans, question papers with answer keys,
 * date sheets, the question bank and a tutor — all worked out inside the system.
 */
export default function AcademicsPage() {
  const [syllabusRefresh, setSyllabusRefresh] = useState(0);
  const [boardRefresh, setBoardRefresh] = useState(0);
  const [tab, setTab] = useState<Tab>("syllabus");
  const [classes, setClasses] = useState<Cls[]>([]);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const [q0, setQ0] = useState<URLSearchParams | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const t = q.get("tab") as Tab | null;
    if (t && TABS.some(([k]) => k === t)) setTab(t);
    if (q.get("classId")) setClassId(q.get("classId")!);
    if (q.get("subjectId")) setSubjectId(q.get("subjectId")!);
    setQ0(q);
    // The curriculum list is already limited to the classes and subjects this person may use, so teachers and
    // staff get the same class picker as the administrator. The older class list is only a fallback.
    fetch("/api/academics?kind=curriculum")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Could not load your classes."))))
      .then((d: { classes: { _id: string; name: string; subjects: Sub[] }[] }) => {
        if (!d.classes?.length) throw new Error("No classes with subjects were found for you.");
        setClasses(d.classes.map((c) => ({ _id: c._id, name: c.name, section: "", subjects: c.subjects })));
      })
      .catch(() => fetch("/api/classes").then((r) => r.json()).then((d) => setClasses(d.classes || [])).catch(() => { setClasses([]); setErr("Classes could not be loaded. Refresh the page or sign in again."); }));
  }, []);

  const cls = classes.find((c) => c._id === classId);
  const subjects = cls?.subjects || [];

  const run = useCallback(async <T,>(fn: () => Promise<T>) => {
    setErr("");
    setOk("");
    setBusy(true);
    try {
      return await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);

  const picker = (needSubject = true) => (
    <>
      <Field label="Class">
        <select className={inputClass} value={classId} onChange={(e) => { setClassId(e.target.value); setSubjectId(""); }}>
          <option value="">Select class</option>
          {classes.map((c) => <option key={c._id} value={c._id}>{c.name}{c.section ? `-${c.section}` : ""}</option>)}
        </select>
      </Field>
      {needSubject ? (
        <Field label="Subject">
          <select className={inputClass} value={subjectId} onChange={(e) => setSubjectId(e.target.value)} disabled={!classId}>
            <option value="">{classId && !subjects.length ? "No subjects in this class" : "Select subject"}</option>
            {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
        </Field>
      ) : null}
    </>
  );

  return (
    <>
      <Hero title="Academics" subtitle="Syllabus, lesson plans, papers, date sheets and a tutor — prepared by the system from your classes, subjects and question bank" />
      <div className="tabs">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" className={`tab${tab === k ? " active" : ""}`} onClick={() => { setTab(k); setErr(""); setOk(""); }}>{l}</button>
        ))}
      </div>
      {err ? <div className="alert err">{err}</div> : null}
      {ok ? <div className="alert ok">{ok}</div> : null}
      {tab === "syllabus" && <CurriculumBoard key={syllabusRefresh + ":" + boardRefresh} run={run} busy={busy} setOk={setOk} refresh={() => setSyllabusRefresh((value) => value + 1)} open={(c, s) => { setClassId(c); setSubjectId(s); }} />}
      {tab === "syllabus" ? <SyllabusTab key={syllabusRefresh} picker={picker} classId={classId} subjectId={subjectId} run={run} busy={busy} setOk={setOk} onChanged={() => setBoardRefresh((value) => value + 1)} /> : null}
      {tab === "lesson" ? <LessonTab key={classId + ":" + subjectId} picker={picker} classId={classId} subjectId={subjectId} run={run} busy={busy} q0={q0} /> : null}
      {tab === "paper" ? <PaperTab key={classId + ":" + subjectId} picker={picker} classId={classId} subjectId={subjectId} run={run} busy={busy} q0={q0} /> : null}
      {tab === "datesheet" ? <Panel title="Date sheet" exportable={false}><a className="btn-primary" href="/exams?tab=datesheet">Open Exam Center date sheet</a></Panel> : null}
      {tab === "bank" ? <BankTab picker={picker} classId={classId} subjectId={subjectId} run={run} busy={busy} setOk={setOk} /> : null}
      {tab === "tutor" ? <TutorTab key={classId + ":" + subjectId} picker={picker} classId={classId} subjectId={subjectId} run={run} busy={busy} /> : null}
    </>
  );
}

type Board = { year: string; classes: { _id: string; name: string; subjects: { _id: string; name: string; state: "none" | "draft" | "published"; board?: string; units: number; topics: number; taughtPercent: number; lessonsPublished: number; lessonsDraft: number }[] }[] };

/** Which stage of the one learning record a class belongs to, from its name. */
function stageOfClass(name: string): "play" | "primary" | "middle" | "secondary" | "senior" {
  const n = name.toLowerCase();
  if (/play|nursery|prep|\bkg\b|kindergarten/.test(n)) return "play";
  const m = n.match(/(\d{1,2}|\bone\b|\btwo\b|\bthree\b|\bfour\b|\bfive\b|\bsix\b|\bseven\b|\beight\b|\bnine\b|\bten\b)/);
  const words = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const num = m ? (/\d/.test(m[1]) ? Number(m[1]) : words.indexOf(m[1]) + 1) : 0;
  if (num >= 1 && num <= 5) return "primary";
  if (num >= 6 && num <= 8) return "middle";
  if (num === 9 || num === 10) return "secondary";
  return "senior";
}

/** One record, Play Group to Degree: each stage with its classes, subjects and published syllabi. */
function StageStrip({ board }: { board: Board }) {
  const stages = [
    { key: "play", label: "Play to Prep", color: STAGE_BY_KEY.play.color },
    { key: "primary", label: "Primary", color: STAGE_BY_KEY.primary.color },
    { key: "middle", label: "Middle", color: STAGE_BY_KEY.middle.color },
    { key: "secondary", label: "Secondary", color: "#6a4bc4" },
    { key: "senior", label: "College and degree", color: "#157a5c" },
  ] as const;
  return (
    <div className="stage-strip" role="list" aria-label="One record, Play Group to Degree">
      {stages.map((stage) => {
        const classes = board.classes.filter((c) => stageOfClass(c.name) === stage.key);
        const subjects = classes.flatMap((c) => c.subjects);
        const live = subjects.filter((s) => s.state === "published").length;
        return (
          <div key={stage.key} role="listitem" className="stage-strip-card" style={{ borderTopColor: stage.color }}>
            <b style={{ color: stage.color }}>{stage.label}</b>
            <span>{classes.length} class{classes.length === 1 ? "" : "es"}</span>
            <span>{live} of {subjects.length} subjects published</span>
          </div>
        );
      })}
    </div>
  );
}

/** Every class and subject on one page: create the starter syllabus, publish it class by class, and open any subject to edit. */
function CurriculumBoard({ run, busy, setOk, refresh, open }: { run: Common["run"]; busy: boolean; setOk: (s: string) => void; refresh: () => void; open: (classId: string, subjectId: string) => void }) {
  const [board, setBoard] = useState<Board | null>(null);
  useEffect(() => {
    fetch("/api/academics?kind=curriculum").then((r) => (r.ok ? r.json() : null)).then(setBoard).catch(() => setBoard(null));
  }, []);
  const totals = (board?.classes || []).flatMap((c) => c.subjects);
  const published = totals.filter((s) => s.state === "published").length;
  const missing = totals.filter((s) => s.state === "none").length;
  async function seed() {
    const result = await run(() => api<{ created: number; skipped: number; gaps: string[]; year: string }>({ action: "seed-class-syllabi" }));
    if (result) { setOk(result.year + " · " + result.created + " added, " + result.skipped + " already saved." + (result.gaps.length ? " Needs syllabus material: " + result.gaps.join("; ") : "")); refresh(); }
  }
  async function earlyPack(classId: string | undefined, label: string) {
    const result = await run(() => api<{ syllabi: number; lessons: number; kept: number; gaps: string[]; year: string }>({ action: "seed-early-years", classId, publish: true }));
    if (result) {
      setOk(label + ": " + result.syllabi + " syllabus" + (result.syllabi === 1 ? "" : "es") + " and " + result.lessons + " interactive lessons added and published." + (result.kept ? " " + result.kept + " existing syllabus" + (result.kept === 1 ? " was" : "es were") + " left as they were." : "") + (result.gaps.length ? " No pack for: " + result.gaps.join("; ") : ""));
      refresh();
    }
  }
  async function publish(classId: string | undefined, value: boolean, label: string) {
    const result = await run(() => api<{ changed: number }>({ action: "publish-class-syllabi", classId, published: value }));
    if (result) { setOk(label + ": " + result.changed + " syllabus" + (result.changed === 1 ? "" : "es") + (value ? " published to students and parents." : " set back to draft.")); refresh(); }
  }
  return (
    <Panel title="Curriculum by class" meta={board ? `${board.year} · ${published} OF ${totals.length} PUBLISHED` : "LOADING"} exportable={false}>
      <div className="row-actions" style={{ marginBottom: 10 }}>
        <button className="btn-ghost" type="button" disabled={busy} onClick={seed}>Create missing starter syllabuses{missing ? ` (${missing})` : ""}</button>
        <button className="btn-ghost" type="button" disabled={busy} onClick={() => earlyPack(undefined, "Play to Class 12")}>Add Play to Class 12 pack</button>
        <button className="btn-primary" type="button" disabled={busy || !totals.length} onClick={() => publish(undefined, true, "All classes")}>Publish all classes</button>
        <Link className="link-btn" href="/visual-lessons">Interactive Lessons</Link>
        <Link className="link-btn" href="/homework">Homework &amp; Diary</Link>
        <Link className="link-btn" href="/exams">Exams &amp; Results</Link>
      </div>
      {!board ? <p>Loading classes…</p> : !board.classes.length ? <EmptyState message="Add classes and subjects first." /> : (
        <>
        <StageStrip board={board} />
        <div className="curriculum-board">
          {board.classes.map((c) => (
            <div className="curriculum-class" key={c._id}>
              <div className="curriculum-class-head">
                <b>{c.name}</b>
                <span>
                  {/play|nursery|prep|\bkg\b|^\s*(class|grade)?\s*([1-9]|1[0-2]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i.test(c.name) ? <button type="button" className="link-btn" disabled={busy} onClick={() => earlyPack(c._id, c.name)}>Add starter pack</button> : null}
                  <button type="button" className="link-btn" disabled={busy} onClick={() => publish(c._id, true, c.name)}>Publish class</button>
                  <button type="button" className="link-btn" disabled={busy} onClick={() => publish(c._id, false, c.name)}>Unpublish</button>
                </span>
              </div>
              <div className="curriculum-subjects">
                {c.subjects.map((s) => (
                  <button key={s._id} type="button" className={`curriculum-chip ${s.state}`} onClick={() => { open(c._id, s._id); window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }); }}>
                    <b>{s.name}{s.board ? <em className="curriculum-source">{s.board}</em> : null}</b>
                    <small>{s.state === "none" ? "No syllabus yet" : `${s.state === "published" ? "Published" : "Draft"} · ${s.taughtPercent}% taught · ${s.topics} topics`}</small>
                    <small>{s.lessonsPublished} interactive lesson{s.lessonsPublished === 1 ? "" : "s"}{s.lessonsDraft ? ` + ${s.lessonsDraft} draft` : ""}</small>
                  </button>
                ))}
                {!c.subjects.length ? <small>No subjects assigned to this class.</small> : null}
              </div>
            </div>
          ))}
        </div>
        </>
      )}
    </Panel>
  );
}

type Common = { picker: (needSubject?: boolean) => React.ReactNode; run: <T>(fn: () => Promise<T>) => Promise<T | undefined>; busy: boolean };

/** Matches the server's session year (April–March). */
function currentAcademicYear() {
  const d = new Date();
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-${String(y + 1).slice(2)}`;
}

type HistoryRow = { index: number; changedAt: string; action: string; title: string; units: number; totalWeeks: number; published: boolean };
type HistoryState = { updatedAt: string; current: { title: string; academicYear: string; totalWeeks: number; units: number; notes: boolean; published: boolean }; revisions: HistoryRow[] };

type LinkedLesson = { _id: string; unit?: string; topic: string; status: "draft" | "published"; interactive?: Parameters<typeof activitiesInLesson>[0] };

/** How much of the curriculum has been taught: topics inside finished units, with units in progress shown apart. */
function curriculumProgress(units: Unit[]) {
  const total = units.reduce((sum, unit) => sum + unit.topics.length, 0);
  const taught = units.filter((unit) => unit.status === "done").reduce((sum, unit) => sum + unit.topics.length, 0);
  const teaching = units.filter((unit) => unit.status === "teaching").reduce((sum, unit) => sum + unit.topics.length, 0);
  return { total, taught, teaching, percent: total ? Math.round((taught / total) * 100) : 0 };
}

function SyllabusTab({ picker, classId, subjectId, run, busy, setOk, onChanged }: Common & { classId: string; subjectId: string; setOk: (s: string) => void; onChanged?: () => void }) {
  const [year, setYear] = useState(currentAcademicYear);
  const [years, setYears] = useState<string[]>(() => [currentAcademicYear()]);
  const [syl, setSyl] = useState<Syl | null>(null);
  const [saved, setSaved] = useState(false);
  const [cov, setCov] = useState<Cov[]>([]);
  const [expanded, setExpanded] = useState<number[]>([]);
  const [termFilter, setTermFilter] = useState<"all" | "first" | "second">("all");
  const [focusNo, setFocusNo] = useState<number | null>(null);
  const [linkedLessons, setLinkedLessons] = useState<LinkedLesson[]>([]);
  const [history, setHistory] = useState<HistoryState | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadCov = useCallback(() => {
    fetch("/api/academics?kind=coverage").then((r) => r.json()).then((d) => setCov(d.coverage || [])).catch(() => setCov([]));
  }, []);
  useEffect(loadCov, [loadCov]);

  useEffect(() => {
    let live = true;
    fetch("/api/academics?kind=syllabus-years").then((r) => r.json()).then((d) => {
      if (!live) return;
      const list: string[] = Array.isArray(d.years) ? d.years : [];
      setYears((current) => {
        const merged = [...current];
        for (const value of list) if (value && !merged.includes(value)) merged.push(value);
        return merged.sort((a, b) => b.localeCompare(a));
      });
    }).catch(() => undefined);
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!classId || !subjectId || !year) {
      setSyl(null);
      setSaved(false);
      setHistory(null);
      return;
    }
    let live = true;
    fetch(`/api/academics?kind=syllabi&classId=${classId}&subjectId=${subjectId}&year=${encodeURIComponent(year)}`).then((r) => r.json()).then((d) => {
      if (!live) return;
      const s = d.syllabi?.[0];
      if (s) {
        setSyl({ ...s, classId, subjectId });
        setSaved(true);
        setExpanded(s.units?.length ? [s.units[0].no] : []);
      } else {
        setSyl(null);
        setSaved(false);
        setHistory(null);
      }
    }).catch(() => {
      if (live) {
        setSyl(null);
        setSaved(false);
      }
    });
    return () => { live = false; };
  }, [classId, subjectId, year]);

  const loadHistory = useCallback(async (id?: string) => {
    if (!id) {
      setHistory(null);
      return;
    }
    setLoadingHistory(true);
    try {
      const response = await fetch(`/api/academics?kind=syllabus-history&id=${id}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load version history.");
      setHistory(data as HistoryState);
    } catch {
      setHistory(null);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (historyOpen && syl?._id && saved) void loadHistory(syl._id);
  }, [historyOpen, syl?._id, saved, loadHistory]);

  useEffect(() => {
    setLinkedLessons([]);
    if (!classId || !subjectId) return;
    const controller = new AbortController();
    fetch(`/api/learning/visual-lessons?classId=${classId}&subjectId=${subjectId}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : { lessons: [] }))
      .then((data) => { if (!controller.signal.aborted) setLinkedLessons(data.lessons || []); })
      .catch(() => {});
    return () => controller.abort();
  }, [classId, subjectId]);

  async function draft() {
    const d = await run(() => api<Syl>({ action: "draft-syllabus", classId, subjectId, academicYear: year }));
    if (d) {
      setSyl({ ...d, classId, subjectId });
      setYear(d.academicYear || year);
      setSaved(false);
      setHistory(null);
      setExpanded(d.units?.length ? [d.units[0].no] : []);
    }
  }
  async function save(published = false) {
    if (!syl) return;
    const d = await run(() => api<{ syllabus: Syl }>({ action: "save-syllabus", ...syl, classId, subjectId, academicYear: syl.academicYear || year, published }));
    if (d) {
      setSyl({ ...d.syllabus, classId, subjectId });
      setSaved(true);
      setOk(published ? "Syllabus and notes published to this class." : syl.published ? "Syllabus saved as a draft. Students and parents no longer see it." : "Syllabus draft saved.");
      loadCov();
      onChanged?.();
      if (historyOpen) void loadHistory(d.syllabus._id);
    }
  }
  async function restore(revisionIndex: number) {
    if (!syl?._id) return;
    const d = await run(() => api<{ restored: boolean; syllabus: Syl }>({ action: "restore-syllabus", id: syl._id, revisionIndex }));
    if (d?.syllabus) {
      setSyl({ ...d.syllabus, classId, subjectId });
      setSaved(true);
      setOk("Previous syllabus version restored and saved as the current draft.");
      loadCov();
      void loadHistory(d.syllabus._id);
    }
  }
  async function setStatus(no: number, status: Unit["status"]) {
    if (!syl) return;
    setSyl({ ...syl, units: syl.units.map((u) => (u.no === no ? { ...u, status } : u)) });
    if (saved && syl._id) await run(() => api({ action: "unit-status", id: syl._id, no, status })).then(loadCov);
  }
  const edit = (i: number, patch: Partial<Unit>) => syl && setSyl({ ...syl, units: syl.units.map((u, j) => (j === i ? { ...u, ...patch } : u)) });
  const editTopic = (i: number, topicIndex: number, value: string) => syl && setSyl({
    ...syl,
    units: syl.units.map((u, j) => (j === i ? { ...u, topics: u.topics.map((topic, k) => (k === topicIndex ? value : topic)) } : u)),
  });
  const addTopic = (i: number) => syl && setSyl({
    ...syl,
    units: syl.units.map((u, j) => (j === i ? { ...u, topics: [...u.topics, ""] } : u)),
  });
  const removeTopic = (i: number, topicIndex: number) => syl && setSyl({
    ...syl,
    units: syl.units.map((u, j) => (j === i ? { ...u, topics: u.topics.filter((_, k) => k !== topicIndex) } : u)),
  });
  const toggleUnit = (no: number) => {
    setFocusNo(no);
    setExpanded((current) => (current.includes(no) ? current.filter((value) => value !== no) : [...current, no]));
  };

  function print() {
    if (!syl) return;
    printHtml(syl.title, `<h1>${esc(syl.title)}</h1><p style="text-align:center" class="small">Academic year ${esc(syl.academicYear)} · ${syl.units.length} units · ${syl.totalWeeks} weeks</p>
      <table><tr><th>#</th><th>Unit</th><th>Topics</th><th>Term</th><th>Weeks</th><th>Status</th></tr>${syl.units.map((u) => `<tr><td>${u.no}</td><td><b>${esc(u.title)}</b>${u.idea ? `<div class="small">${esc(u.idea)}</div>` : ""}</td><td>${esc(u.topics.join(", "))}</td><td>${u.term}</td><td>${u.weekFrom}–${u.weekTo}</td><td>${u.status}</td></tr>`).join("")}</table>`);
  }

  return (
    <>
      <Panel title="Class & subject" exportable={false}>
        <div className="form-grid">
          {picker()}
          <Field label="Academic session">
            <select className={inputClass} value={year} onChange={(e) => setYear(e.target.value)}>
              {years.map((value) => <option key={value} value={value}>{value}{value === currentAcademicYear() ? " (current)" : ""}</option>)}
            </select>
          </Field>
        </div>
        <div className="row-actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn-primary" disabled={!classId || !subjectId || busy} onClick={draft}>{syl ? "Re-draft from curriculum" : "Draft syllabus"}</button>
          {syl ? <button type="button" className="btn-ghost" disabled={busy} onClick={() => save()}>Save draft</button> : null}
          {syl ? <button type="button" className="btn-ghost" onClick={print}>Print</button> : null}
          {syl?._id ? <button type="button" className="btn-ghost" aria-expanded={historyOpen} onClick={() => setHistoryOpen((value) => !value)}>{historyOpen ? "Hide version history" : "Version history"}</button> : null}
        </div>
        <p style={{ margin: "10px 0 0", fontSize: 12, color: "var(--text-dim)" }}>
          Choose an earlier session to read or edit its saved syllabus. Starting a new year does not change existing sessions.
        </p>
      </Panel>
      {syl ? (
        <Panel title={syl.title} meta={`${syl.units.filter((u) => u.status === "done").length}/${syl.units.length} DONE · ${syl.academicYear}${saved ? "" : " · NOT SAVED"}`}>
          <div className="form-grid">
            <Field label="Source: board or curriculum"><input className={inputClass} list="curriculum-sources" maxLength={120} placeholder="Choose, or type your own" value={syl.board || ""} onChange={(e) => setSyl({ ...syl, board: e.target.value })} /><datalist id="curriculum-sources">{["Cambridge", "Oxford", "Federal (SNC)", "Punjab (PCTB)", "Sindh", "KP", "Balochistan", "School's own"].map((name) => <option key={name} value={name} />)}</datalist></Field>
            <Field label="Textbook (optional)"><input className={inputClass} maxLength={200} placeholder="Book name and edition" value={syl.textbook || ""} onChange={(e) => setSyl({ ...syl, textbook: e.target.value })} /></Field>
          </div>
          <Field label="Teacher notes"><textarea className={inputClass} rows={4} value={syl.notes || ""} onChange={(e) => setSyl({ ...syl, notes: e.target.value })} /></Field>
          {(() => {
            const progress = curriculumProgress(syl.units);
            return (
              <div className="syllabus-progress" role="group" aria-label="Curriculum completion">
                <b>Curriculum completion</b>
                <div className="syllabus-progress-bar"><i style={{ width: `${progress.total ? (progress.taught / progress.total) * 100 : 0}%`, background: "#157a5c" }} /><i style={{ width: `${progress.total ? (progress.teaching / progress.total) * 100 : 0}%`, background: "#e8992e" }} /></div>
                <b>{progress.percent}% taught</b>
                <span>{progress.taught} of {progress.total} topics{progress.teaching ? `, ${progress.teaching} being taught` : ""}{syl.textbook ? ` · Textbook: ${syl.textbook}` : ""}</span>
              </div>
            );
          })()}
          <div className="row-actions" style={{ marginTop: 10 }}>
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => save()}>Save draft</button>
            <button type="button" className="btn-primary" disabled={busy} onClick={() => save(true)}>{syl.published ? "Republish syllabus" : "Publish syllabus and notes"}</button>
            <button type="button" className="link-btn" onClick={() => setExpanded(syl.units.map((u) => u.no))}>Expand all</button>
            <button type="button" className="link-btn" onClick={() => setExpanded([])}>Collapse all</button>
            {syl.published ? <button type="button" className="link-btn" disabled={busy} onClick={() => save(false)}>Unpublish</button> : null}
            {syl._id ? <button type="button" className="link-btn danger" disabled={busy} onClick={async () => {
              if (!window.confirm("Delete this syllabus for " + (syl.academicYear || year) + "? Earlier versions are deleted with it. This cannot be undone.")) return;
              const d = await run(() => api<{ ok?: boolean }>({ action: "remove-syllabus", id: syl._id }));
              if (d) { setSyl(null); setOk("Syllabus deleted. You can add a fresh starter from Curriculum by class."); onChanged?.(); }
            }}>Delete syllabus</button> : null}
          </div>
          {syl.published && <p style={{ marginTop: 8 }}>Published to this class.</p>}
          {syl.note && !saved ? <div className="alert warn">{syl.note}</div> : null}
          <div className="syllabus-bar" role="group" aria-label="Syllabus view">
            <span className="syllabus-bar-id"><b>{syl.title}</b>{syl.board ? <em className="curriculum-source">{syl.board}</em> : null}<span>{syl.academicYear}</span></span>
            <span className="syllabus-bar-chips">
              {([["all", "All terms"], ["first", "Term 1"], ["second", "Term 2"]] as const).map(([key, label]) => (
                <button key={key} type="button" className={`syllabus-chip${termFilter === key ? " active" : ""}`} aria-pressed={termFilter === key} onClick={() => setTermFilter(key)}>{label}</button>
              ))}
            </span>
            <span className="syllabus-bar-count">{syl.units.filter((x) => termFilter === "all" || x.term === termFilter).length} of {syl.units.length} units shown</span>
          </div>
          <div className="syllabus-split">
          <div className="syllabus-tree">
            {syl.units.map((u, i) => {
              if (termFilter !== "all" && u.term !== termFilter) return null;
              const open = expanded.includes(u.no);
              const termUnits = syl.units.filter((other) => other.term === u.term);
              const startsTerm = i === 0 || syl.units[i - 1].term !== u.term;
              const termDone = termUnits.filter((other) => other.status === "done").length;
              return (
                <Fragment key={`${u.no}-${i}`}>
                {startsTerm ? (
                  <div className={`syllabus-term-head ${u.term === "first" ? "term-one" : "term-two"}`}>
                    <b>{u.term === "first" ? "Term 1" : "Term 2"}</b>
                    <span>{termUnits.length} unit{termUnits.length === 1 ? "" : "s"} · {termUnits.reduce((sum, other) => sum + other.topics.length, 0)} topics · {termDone} taught</span>
                  </div>
                ) : null}
                <div className="syllabus-unit">
                  <button type="button" className="syllabus-unit-head" aria-expanded={open} aria-controls={`syllabus-unit-${i}`} onClick={() => toggleUnit(u.no)}>
                    <span className="syllabus-unit-no">{String(i + 1).padStart(2, "0")}</span>
                    <span className="syllabus-unit-title">{u.title || "Untitled unit"}</span>
                    <span className="syllabus-unit-meta">
                      <span className={`badge${u.status === "done" ? " present" : u.status === "teaching" ? " warn" : ""}`}>{u.status === "done" ? "Taught" : u.status === "teaching" ? "In progress" : "Planned"}</span>
                      <span className="badge">{u.weekFrom}–{u.weekTo} wk</span>
                      <span className="badge">{u.topics.length} topics</span>
                    </span>
                    <span className="syllabus-caret" aria-hidden="true">{open ? "▾" : "▸"}</span>
                  </button>
                  {open ? (
                    <div className="syllabus-unit-body" id={`syllabus-unit-${i}`}>
                      <div className="form-grid">
                        <Field label="Unit title"><input className={inputClass} value={u.title} onChange={(e) => edit(i, { title: e.target.value })} /></Field>
                        <Field label="Big idea"><textarea className={inputClass} rows={2} value={u.idea || ""} onChange={(e) => edit(i, { idea: e.target.value })} /></Field>
                        <Field label="Term"><select className={inputClass} value={u.term} onChange={(e) => edit(i, { term: e.target.value as Unit["term"] })}><option value="first">First</option><option value="second">Second</option></select></Field>
                        <Field label="Weeks">
                          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                            <input className={inputClass} style={{ width: 72 }} type="number" min={1} aria-label="First week" value={u.weekFrom} onChange={(e) => edit(i, { weekFrom: Number(e.target.value) })} />
                            <span>to</span>
                            <input className={inputClass} style={{ width: 72 }} type="number" min={1} aria-label="Last week" value={u.weekTo} onChange={(e) => edit(i, { weekTo: Number(e.target.value) })} />
                          </div>
                        </Field>
                        <Field label="Status"><select className={inputClass} value={u.status} onChange={(e) => setStatus(u.no, e.target.value as Unit["status"])}><option value="pending">Pending</option><option value="teaching">Teaching</option><option value="done">Done</option></select></Field>
                      </div>
                      <div className="form-grid">
                        <Field label="Teaching periods (optional)"><input className={inputClass} type="number" min={0} max={40} value={u.periods ?? ""} onChange={(e) => edit(i, { periods: e.target.value === "" ? undefined : Number(e.target.value) })} /></Field>
                        <Field label="Minutes per period (optional)"><input className={inputClass} type="number" min={5} max={240} value={u.periodMinutes ?? ""} onChange={(e) => edit(i, { periodMinutes: e.target.value === "" ? undefined : Number(e.target.value) })} /></Field>
                        <Field label="Planned teaching date (optional)"><input className={inputClass} type="date" value={u.plannedOn ? u.plannedOn.slice(0, 10) : ""} onChange={(e) => edit(i, { plannedOn: e.target.value || undefined })} /></Field>
                        <Field label="Learning objectives, one per line (optional)"><textarea className={inputClass} rows={3} value={(u.objectives || []).join("\n")} onChange={(e) => edit(i, { objectives: e.target.value.split("\n") })} /></Field>
                      </div>
                      {(() => {
                        const lessons = linkedLessons.filter((lesson) => lesson.unit === u.title || u.topics.includes(lesson.topic));
                        return (
                          <div className="syllabus-linked">
                            <div className="syllabus-topics-head"><span>Linked learning activities</span><span className="badge">{lessons.length}</span></div>
                            {lessons.length ? lessons.map((lesson) => (
                              <div key={lesson._id} className="syllabus-linked-row">
                                <Link href="/visual-lessons">{lesson.topic}</Link>
                                <span className={`badge${lesson.status === "published" ? " present" : ""}`}>{lesson.status}</span>
                                {activitiesInLesson(lesson.interactive).map((key) => <span key={key} className="badge info">{ACTIVITY_LABELS[key].label}</span>)}
                              </div>
                            )) : <p style={{ margin: "0 0 8px", fontSize: 12, color: "var(--text-dim)" }}>No interactive lessons use this unit yet. Add one in Interactive Lessons and pick this unit.</p>}
                            <div className="row-actions">
                              <Link className="link-btn" href="/visual-lessons">Open Interactive Lessons</Link>
                              {u.topics.slice(0, 1).map((topic) => <Link key={topic} className="link-btn" href={`/academics?tab=lesson&classId=${classId}&subjectId=${subjectId}&topic=${encodeURIComponent(topic)}`}>Lesson plan for {topic}</Link>)}
                            </div>
                          </div>
                        );
                      })()}
                      <div className="syllabus-topics">
                        <div className="syllabus-topics-head"><span>Topics</span><span className="badge">{u.topics.length}</span></div>
                        {u.topics.length ? u.topics.map((topic, topicIndex) => (
                          <div className="syllabus-topic" key={topicIndex}>
                            <span className="syllabus-topic-no">{topicIndex + 1}</span>
                            <input className={inputClass} value={topic} aria-label={`Unit ${i + 1} topic ${topicIndex + 1}`} onChange={(e) => editTopic(i, topicIndex, e.target.value)} />
                            <button type="button" className="link-btn danger" onClick={() => removeTopic(i, topicIndex)}>Remove</button>
                          </div>
                        )) : <p style={{ margin: "0 0 8px", fontSize: 12, color: "var(--text-dim)" }}>No topics yet — add the lessons for this unit.</p>}
                        <button type="button" className="link-btn" onClick={() => addTopic(i)}>+ Add topic</button>
                      </div>
                      <div className="row-actions" style={{ marginTop: 12 }}>
                        <button type="button" className="link-btn danger" onClick={() => setSyl({ ...syl, units: syl.units.filter((_, j) => j !== i) })}>Remove unit</button>
                      </div>
                    </div>
                  ) : null}
                </div>
                </Fragment>
              );
            })}
          </div>
          {(() => {
            const unit = syl.units.find((candidate) => candidate.no === focusNo) || null;
            const lessons = unit ? linkedLessons.filter((lesson) => lesson.unit === unit.title || unit.topics.includes(lesson.topic)) : [];
            return (
              <aside className="syllabus-detail" aria-label="Unit detail">
                {!unit ? <p className="muted">Select a unit to see its detail here: topics, objectives, status and linked lessons.</p> : (
                  <>
                    <small>{unit.term === "first" ? "Term 1" : "Term 2"} · weeks {unit.weekFrom}–{unit.weekTo}</small>
                    <h4>{unit.title || "Untitled unit"}</h4>
                    {unit.idea ? <p>{unit.idea}</p> : null}
                    <div className="syllabus-detail-status" role="group" aria-label="Unit status">
                      {([["pending", "Planned"], ["teaching", "In progress"], ["done", "Taught"]] as const).map(([value, label]) => (
                        <button key={value} type="button" aria-pressed={unit.status === value} className={unit.status === value ? "on" : ""} disabled={busy} onClick={() => setStatus(unit.no, value)}>{label}</button>
                      ))}
                    </div>
                    {(unit.objectives || []).filter((line) => line.trim()).length ? <><b>Objectives</b><ul>{(unit.objectives || []).filter((line) => line.trim()).map((line, k) => <li key={k}>{line}</li>)}</ul></> : null}
                    <b>Topics ({unit.topics.length})</b>
                    <ul>{unit.topics.map((topic, k) => <li key={k}>{topic}</li>)}</ul>
                    <b>Linked activities ({lessons.length})</b>
                    <div className="row-actions">
                      <Link className="link-btn" href="/visual-lessons">Interactive Lessons</Link>
                      {unit.topics.slice(0, 1).map((topic) => <Link key={topic} className="link-btn" href={`/academics?tab=lesson&classId=${classId}&subjectId=${subjectId}&topic=${encodeURIComponent(topic)}`}>Lesson plan</Link>)}
                      <Link className="link-btn" href="/homework">Homework</Link>
                    </div>
                  </>
                )}
              </aside>
            );
          })()}
          </div>
          <button type="button" className="link-btn" style={{ marginTop: 12 }} onClick={() => setSyl({ ...syl, units: [...syl.units, { no: syl.units.length + 1, title: "New unit", idea: "", topics: [], term: "second", weekFrom: Math.max(1, syl.totalWeeks - 4), weekTo: Math.max(2, syl.totalWeeks - 3), status: "pending" }] })}>+ Add unit</button>
        </Panel>
      ) : classId && subjectId ? <Panel exportable={false}><EmptyState message={`No syllabus saved for ${year}. Press Draft syllabus to build one for this session.`} /></Panel> : null}
      {historyOpen ? (
        <Panel title="Version history" meta={loadingHistory ? "LOADING" : `${history?.revisions.length || 0} EARLIER VERSIONS`} exportable={false}>
          {loadingHistory ? <p>Loading version history…</p> : !history ? (
            <EmptyState message="Save the syllabus once to start keeping versions." />
          ) : (
            <>
              <div className="syllabus-current">
                <div>
                  <strong>Current version</strong>
                  <div style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 2 }}>
                    {history.current.title} · {history.current.units} units · {history.current.academicYear}
                    {history.updatedAt ? ` · updated ${new Date(history.updatedAt).toLocaleString()}` : ""}
                  </div>
                </div>
                <span className={`badge${history.current.published ? " present" : ""}`}>{history.current.published ? "published" : "draft"}</span>
              </div>
              {history.revisions.length ? (
                <div className="table-scroll">
                  <table className="reg">
                    <thead><tr><th>Saved</th><th>Action</th><th>Title</th><th>Units</th><th>State</th><th /></tr></thead>
                    <tbody>
                      {history.revisions.map((row) => (
                        <tr key={row.index}>
                          <td style={{ whiteSpace: "nowrap" }}>{row.changedAt ? new Date(row.changedAt).toLocaleString() : "—"}</td>
                          <td><span className="badge info">{row.action}</span></td>
                          <td>{row.title}</td>
                          <td>{row.units}</td>
                          <td>{row.published ? "Published" : "Draft"}</td>
                          <td><button type="button" className="link-btn" disabled={busy} onClick={() => restore(row.index)}>Restore</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <EmptyState message="No earlier version yet. The next save will keep this version." />}
            </>
          )}
        </Panel>
      ) : null}
      <Panel title="Syllabus progress (this year)" meta={`${cov.length} SAVED`}>
        {!cov.length ? <EmptyState message="No syllabus saved yet." /> : (
          <table className="reg">
            <thead><tr><th>Class</th><th>Subject</th><th>Done</th><th>Should be done by now</th><th>Now teaching</th></tr></thead>
            <tbody>{cov.map((c) => <tr key={c.id}><td>{c.className}</td><td>{c.subject}</td><td>{c.done}/{c.total}</td><td style={{ color: c.behind ? "var(--red)" : undefined }}>{c.due}{c.behind ? ` (${c.behind} behind)` : ""}</td><td>{c.current}</td></tr>)}</tbody>
          </table>
        )}
      </Panel>
    </>
  );
}

function SavedWork<T>({ kind, classId, subjectId, content, onOpen, busy }: {
  kind: "lesson" | "paper"; classId: string; subjectId: string; content: T | null;
  onOpen: (content: T) => void; busy: boolean;
}) {
  type Saved = { _id: string; title: string; content: T };
  const [records, setRecords] = useState<Saved[]>([]);
  const [selected, setSelected] = useState("");
  const [opened, setOpened] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!classId || !subjectId) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ kind, classId, subjectId });
    void fetch("/api/academics/artifacts?" + query, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) setRecords(data.records);
      }).catch(() => {
        if (!controller.signal.aborted) setNotice("Could not load saved work.");
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [kind, classId, subjectId]);

  async function save(id?: string) {
    setSaving(true);
    try {
      const response = await fetch("/api/academics/artifacts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, kind, classId, subjectId, content }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save.");
      const saved: Saved = data.record;
      setRecords((previous) => [saved, ...previous.filter((item) => item._id !== saved._id)]);
      setSelected(saved._id);
      setOpened(saved._id);
      setNotice("Saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    setSaving(true);
    try {
      const response = await fetch("/api/academics/artifacts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publish: opened, classId, subjectId }),
      });
      const data = await response.json();
      setNotice(response.ok ? "Saved paper published to this class." : data.error || "Could not publish.");
    } catch {
      setNotice("Could not publish.");
    } finally {
      setSaving(false);
    }
  }

  const [attempts, setAttempts] = useState<{ studentId: string; studentName?: string; answers: string[]; obtainedMarks?: number; autoMarkedTotal?: number; pendingReview?: number; manualMarks?: number; finalMarks?: number; reviewNote?: string; checkedScript?: { name: string; size: number; uploadedAt: string } }[]>();
  const [insights, setInsights] = useState<{ submitted: number; objective: { section: string; question: string; marks: number; correct: number; attempts: number; percent: number; reteach: boolean }[]; weakTopics: { section: string; question: string; percent: number }[] }>();
  async function reviewSubmissions() {
    setSaving(true);
    try {
      const query = new URLSearchParams({ kind, classId, subjectId, attempts: opened });
      const response = await fetch("/api/academics/artifacts?" + query);
      if (!response.ok) throw new Error();
      setAttempts((await response.json()).attempts);
    } catch {
      setNotice("Could not load submissions.");
    } finally {
      setSaving(false);
    }
  }

  async function loadInsights() {
    setSaving(true);
    try {
      const query = new URLSearchParams({ kind, classId, subjectId, insights: opened });
      const response = await fetch("/api/academics/artifacts?" + query);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load analysis.");
      setInsights(data);
      setNotice(data.weakTopics?.length ? `${data.weakTopics.length} topic(s) need reteaching.` : "No weak objective topic found from submitted papers.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not load analysis."); }
    finally { setSaving(false); }
  }

  async function reviewAttempt(studentId: string, current = 0) {
    const value = window.prompt("Manual marks for descriptive answers", String(current));
    if (value === null) return;
    const manualMarks = Number(value);
    if (!Number.isFinite(manualMarks) || manualMarks < 0) { setNotice("Enter a valid non-negative mark."); return; }
    const reviewNote = window.prompt("Optional teacher feedback", "") || "";
    setSaving(true);
    try {
      const response = await fetch("/api/academics/artifacts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ review: opened, studentId, classId, subjectId, manualMarks, reviewNote }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save review.");
      setAttempts((currentAttempts) => currentAttempts?.map((attempt) => attempt.studentId === studentId ? { ...attempt, manualMarks, finalMarks: data.finalMarks, reviewNote, pendingReview: 0 } : attempt));
      setNotice("Teacher review saved. Final marks are ready for the result workflow.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not save review."); }
    finally { setSaving(false); }
  }

  async function uploadCheckedScript(studentId: string, file: File) {
    setSaving(true);
    try {
      const body = new FormData();
      body.append("paperId", opened); body.append("studentId", studentId); body.append("classId", classId); body.append("subjectId", subjectId); body.append("file", file);
      const response = await fetch("/api/academics/artifacts/script", { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not upload checked script.");
      setAttempts((currentAttempts) => currentAttempts?.map((attempt) => attempt.studentId === studentId ? { ...attempt, checkedScript: data.checkedScript } : attempt));
      setNotice("Checked paper attached to this student's submission.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not upload checked script."); }
    finally { setSaving(false); }
  }

  async function postReviewedMarks() {
    setSaving(true);
    try {
      const response = await fetch("/api/academics/artifacts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postResults: opened, classId, subjectId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not post results.");
      setNotice(`${data.students} reviewed result(s) posted to Exams & Results.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not post results."); }
    finally { setSaving(false); }
  }

  const chosen = records.find((item) => item._id === selected);
  return <div className="row-actions" style={{ marginTop: 12 }}>
    <select aria-label="Saved work" className={inputClass} value={selected} onChange={(e) => setSelected(e.target.value)} disabled={saving || busy}>
      <option value="">Select saved work</option>
      {records.map((item) => <option key={item._id} value={item._id}>{item.title}</option>)}
    </select>
    <button type="button" className="btn-ghost" disabled={!chosen || saving || busy} onClick={() => {
      if (!chosen) return;
      onOpen(chosen.content);
      setOpened(chosen._id);
      setAttempts(undefined);
      setInsights(undefined);
      setNotice("");
    }}>Open saved</button>
    <button type="button" className="btn-ghost" disabled={!content || saving || loading || busy || !classId || !subjectId} onClick={() => save()}>Save as new</button>
    {opened && <button type="button" className="btn-primary" disabled={!content || saving || busy} onClick={() => save(opened)}>Update saved</button>}
    {kind === "paper" && opened && <button type="button" className="btn-ghost" disabled={saving || busy} onClick={publish}>Publish saved paper online</button>}
    {kind === "paper" && opened && <button type="button" className="btn-ghost" disabled={saving || busy} onClick={reviewSubmissions}>Review submissions</button>}
    {kind === "paper" && opened && <button type="button" className="btn-ghost" disabled={saving || busy} onClick={loadInsights}>AI learning analysis</button>}
    {kind === "paper" && opened && attempts?.some((attempt) => attempt.finalMarks !== undefined) && <button type="button" className="btn-primary" disabled={saving || busy} onClick={() => void postReviewedMarks()}>Post reviewed marks to Exams</button>}
    <span role="status">{notice}</span>
    {attempts && <div style={{ width: "100%" }}>
      {attempts.length ? attempts.map((attempt) => <details key={attempt.studentId}>
        <summary>{attempt.studentName || "Student"}{attempt.finalMarks !== undefined ? ` · Final: ${attempt.finalMarks}` : ""}</summary>
        {attempt.obtainedMarks !== undefined && <p>Objective marks: {attempt.obtainedMarks} / {attempt.autoMarkedTotal}. Pending review: {attempt.pendingReview}.</p>}
        <ol>{attempt.answers.map((answer, index) => <li key={index}>{answer || "Unanswered"}</li>)}</ol>
        <button type="button" className="btn-primary" disabled={saving} onClick={() => void reviewAttempt(attempt.studentId, attempt.manualMarks || 0)}>Add / update descriptive marks</button>
        <label className="btn-ghost" style={{ marginLeft: 8, display: "inline-block", cursor: "pointer" }}>Attach checked PDF / image<input type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp" disabled={saving} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void uploadCheckedScript(attempt.studentId, file); }} /></label>
        {attempt.checkedScript && <a style={{ marginLeft: 8 }} target="_blank" rel="noreferrer" href={`/api/academics/artifacts/script?paperId=${opened}&studentId=${attempt.studentId}&classId=${classId}&subjectId=${subjectId}`}>Open attached checked paper: {attempt.checkedScript.name}</a>}
      </details>) : <p>No submissions yet.</p>}
    </div>}
    {insights && <div style={{ width: "100%" }}><h4>Learning analysis · {insights.submitted} submission(s)</h4>
      {!insights.objective.length ? <p>No objective questions are available for automatic analysis.</p> : <table className="reg"><thead><tr><th>Section</th><th>Question</th><th>Correct</th><th>Class performance</th><th>Action</th></tr></thead><tbody>{insights.objective.map((item, index) => <tr key={index}><td>{item.section}</td><td>{item.question}</td><td>{item.correct}/{item.attempts}</td><td>{item.percent}%</td><td>{item.reteach ? "Reteach in next lesson" : "On track"}</td></tr>)}</tbody></table>}
    </div>}
  </div>;
}

function LessonTab({ picker, classId, subjectId, run, busy, q0 }: Common & { classId: string; subjectId: string; q0: URLSearchParams | null }) {
  const [topic, setTopic] = useState("");
  const [minutes, setMinutes] = useState(40);
  const [planVersion, setPlanVersion] = useState(0);
  const [plan, setPlan] = useState<Plan | null>(null);
  const make = useCallback(async (t = topic) => {
    const p = await run(() => api<Plan>({ action: "lesson", topic: t, classId: classId || undefined, subjectId: subjectId || undefined, minutes }));
    if (p) { setPlan(p); setPlanVersion((version) => version + 1); }
  }, [topic, classId, subjectId, minutes, run]);
  useEffect(() => {
    const t = q0?.get("topic");
    if (t) {
      setTopic(t);
      void make(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q0]);
  function print() {
    if (!plan) return;
    printHtml(`Lesson plan — ${plan.topic}`, `<h1>Lesson Plan</h1><div class="meta"><span><b>Topic:</b> ${esc(plan.topic)}</span><span><b>Class:</b> ${esc(plan.className || "—")}</span><span><b>Subject:</b> ${esc(plan.subject || "—")}</span><span><b>Time:</b> ${plan.minutes} min</span></div>
      <h2>Objectives</h2><ol>${plan.objectives.map((o) => `<li>${esc(o)}</li>`).join("")}</ol>
      <h2>Materials</h2><p>${esc(plan.materials.join(" · "))}</p>
      <h2>Steps</h2><table><tr><th>Min</th><th>Step</th><th>Teacher / students do</th></tr>${plan.steps.map((s) => `<tr><td>${s.min}</td><td>${esc(s.title)}</td><td>${esc(s.detail)}</td></tr>`).join("")}</table>
      <h2>Assessment</h2><ol>${plan.assessment.map((a) => `<li>${esc(a)}</li>`).join("")}</ol>${plan.answers.length ? `<p class="small">Answers: ${esc(plan.answers.join(" | "))}</p>` : ""}
      <h2>Homework</h2><p>${esc(plan.homework)}</p><h2>Differentiation</h2><p>${esc(plan.differentiation)}</p>`);
  }
  return (
    <>
      <Panel title="Lesson plan" exportable={false}>
        <div className="form-grid">
          <Field label="Topic" required><input className={inputClass} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Photosynthesis, Fractions, Active and passive voice" /></Field>
          <Field label="Minutes"><input className={inputClass} type="number" min={20} max={120} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} /></Field>
          {picker()}
        </div>
        <SyllabusTopics classId={classId} subjectId={subjectId} current={topic} onPick={(picked) => { setTopic(picked); void make(picked); }} />
        <div className="row-actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn-primary" disabled={topic.trim().length < 3 || busy} onClick={() => make()}>Make lesson plan</button>
          {plan ? <button type="button" className="btn-ghost" onClick={print}>Print</button> : null}
        </div>
        {classId && subjectId && <SavedWork key={planVersion} kind="lesson" classId={classId} subjectId={subjectId} content={plan} onOpen={setPlan} busy={busy} />}
      </Panel>
      {plan ? (
        <Panel title={`${plan.topic}${plan.className ? ` — ${plan.className}` : ""}`} meta={`${plan.minutes} MIN${plan.unit ? ` · ${plan.unit.toUpperCase()}` : ""}`}>
          <Field label="Lesson title"><input className={inputClass} value={plan.topic} onChange={(e) => setPlan({ ...plan, topic: e.target.value })} /></Field>
          {(["objectives", "materials", "assessment", "answers"] as const).map((field) =>
            <Field key={field} label={field[0].toUpperCase() + field.slice(1)}>
              <textarea className={inputClass} value={plan[field].join("\n")} onChange={(e) => setPlan({ ...plan, [field]: e.target.value.split("\n") })} />
            </Field>
          )}
          {plan.steps.map((step, index) => <Field key={index} label={"Lesson step " + (index + 1)}>
            <input aria-label="Step minutes" type="number" min={0} className={inputClass} value={step.min} onChange={(e) => setPlan({ ...plan, steps: plan.steps.map((item, i) => i === index ? { ...item, min: Number(e.target.value) } : item) })} />
            <input aria-label="Step title" className={inputClass} value={step.title} onChange={(e) => setPlan({ ...plan, steps: plan.steps.map((item, i) => i === index ? { ...item, title: e.target.value } : item) })} />
            <textarea aria-label="Step instructions" className={inputClass} value={step.detail} onChange={(e) => setPlan({ ...plan, steps: plan.steps.map((item, i) => i === index ? { ...item, detail: e.target.value } : item) })} />
          </Field>)}
          <Field label="Homework"><textarea className={inputClass} value={plan.homework} onChange={(e) => setPlan({ ...plan, homework: e.target.value })} /></Field>
          <Field label="Differentiation"><textarea className={inputClass} value={plan.differentiation} onChange={(e) => setPlan({ ...plan, differentiation: e.target.value })} /></Field>
        </Panel>
      ) : null}
    </>
  );
}

function PaperTab({ picker, classId, subjectId, run, busy, q0 }: Common & { classId: string; subjectId: string; q0: URLSearchParams | null }) {
  const [marks, setMarks] = useState("");
  const [term, setTerm] = useState("Monthly Test");
  const [mix, setMix] = useState({ mcq: "", short: "", long: "" });
  const [paperVersion, setPaperVersion] = useState(0);
  const [paper, setPaper] = useState<Paper | null>(null);
  const make = useCallback(async (seed?: number) => {
    const p = await run(() => api<Paper>({ action: "paper", classId, subjectId, totalMarks: Number(marks) || undefined, term, seed, mcq: mix.mcq === "" ? undefined : Number(mix.mcq), short: mix.short === "" ? undefined : Number(mix.short), long: mix.long === "" ? undefined : Number(mix.long) }));
    if (p) { setPaper(p); setPaperVersion((version) => version + 1); }
  }, [classId, subjectId, marks, term, mix, run]);
  useEffect(() => {
    if (q0?.get("tab") === "paper" && q0.get("classId") && q0.get("subjectId")) {
      if (q0.get("marks")) setMarks(q0.get("marks")!);
      void make(Number(q0.get("seed")) || undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q0]);
  function print(withKey: boolean) {
    if (!paper) return;
    let n = 0;
    const body = paper.sections.map((s) => `<h2>${esc(s.title)}</h2><p class="small">${esc(s.instructions)}</p><ol start="${n + 1}">${s.questions.map((q) => { n++; return `<li>${esc(q.text).replace(/\n/g, "<br>")}${q.options ? `<div class="opts">${q.options.map((o, i) => `<span>(${"abcd"[i] || i + 1}) ${esc(o)}</span>`).join("")}</div>` : ""}${withKey ? `<div class="small"><b>Answer:</b> ${esc(q.answer || "Teacher to mark")}</div>` : ""}</li>`; }).join("")}</ol>`).join("");
    printHtml(`${paper.subject} ${paper.className}${withKey ? " — answer key" : ""}`, `<h1>${esc(paper.school)}</h1><p style="text-align:center"><b>${esc(paper.term)}${withKey ? " — ANSWER KEY" : ""}</b></p>
      <div class="meta"><span><b>Class:</b> ${esc(paper.className)}</span><span><b>Subject:</b> ${esc(paper.subject)}</span><span><b>Time:</b> ${paper.minutes} min</span><span><b>Total marks:</b> ${paper.totalMarks}</span></div>
      ${withKey ? "" : `<div class="meta"><span>Name: ____________________</span><span>Roll no: ________</span><span>Marks obtained: ______</span></div>`}${body}`);
  }
  return (
    <>
      <Panel title="Paper maker" exportable={false}>
        <div className="form-grid">
          {picker()}
          <Field label="Exam / test name"><input className={inputClass} value={term} onChange={(e) => setTerm(e.target.value)} /></Field>
          <Field label="Total marks (blank = automatic)"><input className={inputClass} type="number" value={marks} onChange={(e) => setMarks(e.target.value)} /></Field>
          <Field label="MCQs"><input className={inputClass} type="number" min={0} placeholder="auto" value={mix.mcq} onChange={(e) => setMix({ ...mix, mcq: e.target.value })} /></Field>
          <Field label="Short questions"><input className={inputClass} type="number" min={0} placeholder="auto" value={mix.short} onChange={(e) => setMix({ ...mix, short: e.target.value })} /></Field>
          <Field label="Long questions"><input className={inputClass} type="number" min={0} placeholder="auto" value={mix.long} onChange={(e) => setMix({ ...mix, long: e.target.value })} /></Field>
        </div>
        <div className="row-actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn-primary" disabled={!classId || !subjectId || busy} onClick={() => make()}>{paper ? "Make another version" : "Make paper"}</button>
          {paper ? <><button type="button" className="btn-ghost" onClick={() => print(false)}>Print paper</button><button type="button" className="btn-ghost" onClick={() => print(true)}>Print answer key</button></> : null}
        </div>
        <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Questions come from your Question bank first (and the saved syllabus); the rest are written by the system. Maths questions are calculated with answers.</p>
        {classId && subjectId && <SavedWork key={paperVersion} kind="paper" classId={classId} subjectId={subjectId} content={paper} onOpen={setPaper} busy={busy} />}
      </Panel>
      {paper ? (
        <Panel title={`${paper.subject} — ${paper.className}`} meta={`${paper.totalMarks} MARKS · ${paper.fromBank} FROM BANK · ${paper.generated} GENERATED`}>
          {paper.sections.map((s, i) => (
            <div key={i} style={{ marginBottom: 14 }}>
              <h4>{s.title}</h4>
              <div className="muted" style={{ fontSize: 12 }}>{s.instructions}</div>
              <ol>{s.questions.map((q, j) => <li key={j} style={{ whiteSpace: "pre-line", margin: "6px 0" }}>{q.text}{q.options ? <div className="muted">{q.options.map((o, k) => `(${"abcd"[k]}) ${o}`).join("   ")}</div> : null}{q.answer ? <div style={{ fontSize: 11, color: "var(--jade)" }}>Answer: {q.answer}</div> : null}</li>)}</ol>
            </div>
          ))}
        </Panel>
      ) : null}
    </>
  );
}

function BankTab({ picker, classId, subjectId, run, busy, setOk }: Common & { classId: string; subjectId: string; setOk: (s: string) => void }) {
  const [list, setList] = useState<Q[]>([]);
  const empty = { type: "short", text: "", options: ["", "", "", ""], answer: "", marks: "", unit: "" };
  const [f, setF] = useState(empty);
  const load = useCallback(() => {
    const p = new URLSearchParams({ kind: "questions" });
    if (subjectId) p.set("subjectId", subjectId);
    if (classId) p.set("classId", classId);
    fetch(`/api/academics?${p}`).then((r) => r.json()).then((d) => setList(d.questions || [])).catch(() => setList([]));
  }, [classId, subjectId]);
  useEffect(load, [load]);
  async function add() {
    const d = await run(() => api({ action: "add-question", subjectId, classId: classId || undefined, ...f, marks: Number(f.marks) || undefined, options: f.type === "mcq" ? f.options : undefined }));
    if (d) {
      setF({ ...empty, type: f.type, unit: f.unit });
      setOk("Question added.");
      load();
    }
  }
  async function remove(id: string) {
    if (!confirm("Delete this question?")) return;
    await run(() => api({ action: "remove-question", id }));
    load();
  }
  const counts = useMemo(() => ({ mcq: list.filter((q) => q.type === "mcq").length, short: list.filter((q) => q.type === "short").length, long: list.filter((q) => q.type === "long").length }), [list]);
  return (
    <>
      <Panel title="Add a question" exportable={false}>
        <div className="form-grid">
          {picker()}
          <Field label="Type"><select className={inputClass} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="mcq">MCQ</option><option value="short">Short</option><option value="long">Long</option></select></Field>
          <Field label="Unit / chapter (optional)"><input className={inputClass} value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} /></Field>
          <Field label="Marks"><input className={inputClass} type="number" value={f.marks} placeholder={f.type === "mcq" ? "1" : f.type === "short" ? "2" : "5"} onChange={(e) => setF({ ...f, marks: e.target.value })} /></Field>
        </div>
        <div className="form-grid one" style={{ marginTop: 10 }}>
          <Field label="Question" required><textarea className={inputClass} rows={2} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></Field>
        </div>
        {f.type === "mcq" ? (
          <div className="form-grid" style={{ marginTop: 10 }}>
            {f.options.map((o, i) => <Field key={i} label={`Option ${"ABCD"[i]}`}><input className={inputClass} value={o} onChange={(e) => setF({ ...f, options: f.options.map((x, j) => (j === i ? e.target.value : x)) })} /></Field>)}
          </div>
        ) : null}
        <div className="form-grid one" style={{ marginTop: 10 }}>
          <Field label="Answer (for the answer key)"><input className={inputClass} value={f.answer} onChange={(e) => setF({ ...f, answer: e.target.value })} /></Field>
        </div>
        <div className="row-actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn-primary" disabled={!subjectId || f.text.trim().length < 3 || busy} onClick={add}>Add question</button>
          <button type="button" className="btn-ghost" disabled={!classId || !subjectId || busy} onClick={async () => {
            const d = await run(() => api<{ created: number; message: string }>({ action: "import-lesson-questions", classId, subjectId }));
            if (d) { setOk(d.message); load(); }
          }}>Import quiz questions from lessons</button>
          <button type="button" className="btn-ghost" disabled={!classId || !subjectId || busy} onClick={async () => {
            const d = await run(() => api<{ created: number; message: string }>({ action: "seed-question-bank", classId, subjectId }));
            if (d) { setOk(d.message); load(); }
          }}>Add draft starter questions</button>
        </div>
        <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Choose a class and subject first. Imported and draft questions are marked for review: check the answers before using them in an exam.</p>
      </Panel>
      <Panel title="Question bank" meta={`${counts.mcq} MCQ · ${counts.short} SHORT · ${counts.long} LONG`}>
        {!list.length ? <EmptyState message={subjectId ? "No questions for this subject yet." : "Choose a class and subject, or add questions."} /> : (
          <table className="reg">
            <thead><tr><th>Type</th><th>Question</th><th>Answer</th><th>Marks</th><th>Subject</th><th /></tr></thead>
            <tbody>{list.map((q) => <tr key={q._id}><td>{q.type}</td><td>{q.text}{q.options ? <div className="muted" style={{ fontSize: 11 }}>{q.options.join(" / ")}</div> : null}</td><td>{q.answer || "—"}</td><td>{q.marks}</td><td>{q.subjectId?.name}{q.classId ? ` · ${q.classId.name}-${q.classId.section}` : ""}</td><td><button type="button" className="link-btn danger" onClick={() => remove(q._id)}>Delete</button></td></tr>)}</tbody>
          </table>
        )}
      </Panel>
    </>
  );
}

function TutorTab({ picker, classId, subjectId, run, busy }: Common & { classId: string; subjectId: string }) {
  const [topic, setTopic] = useState("");
  const [res, setRes] = useState<Tutor | null>(null);
  async function ask() {
    const d = await run(() => api<Tutor>({ action: "tutor", topic, classId, subjectId }));
    if (d) setRes(d);
  }
  return (
    <>
      <Panel title="Ask the teacher" exportable={false}>
        <div className="form-grid one">
          {picker()}
          <Field label="Topic"><input className={inputClass} value={topic} onChange={(e) => setTopic(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && topic.trim().length > 2) void ask(); }} placeholder="e.g. photosynthesis, fractions, two-nation theory, Ohm's law" /></Field>
        </div>
        <button type="button" className="btn-primary" style={{ marginTop: 12 }} disabled={topic.trim().length < 3 || busy} onClick={ask}>Explain</button>
        <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Uses the built-in curriculum notes plus this school&apos;s own lectures, materials and question bank. The ✦ Ask assistant can explain in more depth when the offline AI model is switched on.</p>
      </Panel>
      {res ? (
        <Panel title={res.top ? res.top.unit.title : "Nothing found in the curriculum notes"} meta={res.top ? `${res.top.family.toUpperCase()} · ${res.top.band.toUpperCase()}` : undefined}>
          {res.top ? (
            <>
              <p style={{ fontSize: 15 }}><b>Key idea:</b> {res.top.unit.idea}</p>
              <p><b>Sub-topics:</b> {res.top.unit.topics.join(", ")}</p>
              {res.also.length ? <p className="muted">Related: {res.also.map((a) => `${a.unit.title} (${a.family}, ${a.band})`).join(" · ")}</p> : null}
            </>
          ) : <EmptyState message="Add a lecture or material on this topic in Distance Learning so students can find it here." />}
          {res.practice.length ? <><h4>Practice</h4><ol>{res.practice.map((p, i) => <li key={i}>{p.q} <span className="muted">— answer: {p.a}</span></li>)}</ol></> : null}
          {res.bank.length ? <><h4>From the question bank</h4><ol>{res.bank.map((b) => <li key={b._id}>{b.text}{b.answer ? <span className="muted"> — {b.answer}</span> : null}</li>)}</ol></> : null}
          {res.lectures.length || res.materials.length ? (
            <>
              <h4>School lectures &amp; materials</h4>
              <ul>
                {res.lectures.map((l) => <li key={l._id}><a href={l.recordingUrl || l.meetingUrl || "/distance-learning"} target="_blank" rel="noreferrer">▶ {l.title}</a></li>)}
                {res.materials.map((m) => <li key={m._id}><a href={m.url} target="_blank" rel="noreferrer">📄 {m.title}</a></li>)}
              </ul>
            </>
          ) : null}
        </Panel>
      ) : null}
    </>
  );
}
